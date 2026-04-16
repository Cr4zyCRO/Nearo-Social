const database = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class Post {
  constructor(post) {
    this.id = post.id;
    this.id = post.id;
    this.user_id = post.user_id;
    this.content = post.content;
    this.visibility = post.visibility || 'regular';
    this.created_at = post.created_at;
  }

  // Creates a new post inside a transaction:
  // 1. Inserts the post row with content and visibility.
  // 2. Increments the author's post_count.
  // 3. Inserts any uploaded media files into post_media with their type and position.
  // 4. If visibility is 'circles', links the post to the specified circle IDs.
  // Returns the fully hydrated post object via findById.
  static async create(
    { id, user_id, content, visibility, circleIds = [] },
    files = [],
  ) {
    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();

      const postSql = `
      INSERT INTO posts (id, user_id, content, visibility)
      VALUES (?, ?, ?, ?)
    `;

      await connection.execute(postSql, [
        id,
        user_id,
        content,
        visibility || 'regular',
      ]);

      await connection.execute(
        'UPDATE users SET post_count = post_count + 1 WHERE id = ?',
        [user_id],
      );

      if (files && files.length > 0) {
        const mediaSql = `
            INSERT INTO post_media (id, post_id, url, type, position) 
            VALUES ?
        `;

        const mediaValues = files.map((file, index) => {
          const type = file.mimetype.startsWith('video') ? 'video' : 'image';

          // Result: /uploads/1111-2222-3333/my-image.jpg
          const url = `/uploads/${user_id}/${file.filename}`;

          return [uuidv4(), id, url, type, index];
        });

        await connection.query(mediaSql, [mediaValues]);
      }

      if (visibility === 'circles' && circleIds.length > 0) {
        const circleSql = `INSERT INTO post_circles (post_id, circle_id) VALUES ?`;
        const circleValues = circleIds.map((circleId) => [id, circleId]);
        await connection.query(circleSql, [circleValues]);
      }

      await connection.commit();

      return this.findById(id);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // Finds a single post by ID, joining in the author's username and avatar.
  // Also fetches and attaches the post's media rows ordered by position.
  // Returns undefined if no post with that ID exists.
  static async findById(id) {
    const sql = `
      SELECT p.*, u.username, u.avatar_url 
      FROM posts p 
      JOIN users u ON p.user_id = u.id 
      WHERE p.id = ?
    `;
    const [rows] = await database.execute(sql, [id]);

    if (rows[0]) {
      const [media] = await database.execute(
        'SELECT * FROM post_media WHERE post_id = ? ORDER BY position ASC',
        [id],
      );
      rows[0].media = media;
    }

    return rows[0];
  }

  // Deletes a post and decrements the author's post_count.
  // Associated media rows are removed via ON DELETE CASCADE in the DB schema.
  static async delete(id) {
    const [rows] = await database.execute('SELECT user_id FROM posts WHERE id = ?', [id]);
    await database.execute('DELETE FROM posts WHERE id = ?', [id]);
    if (rows[0]) {
      await database.execute(
        'UPDATE users SET post_count = GREATEST(post_count - 1, 0) WHERE id = ?',
        [rows[0].user_id],
      );
    }
  }

  // Updates the text content of a post. Media is not modified by this method.
  static async update(id, { content }) {
    await database.execute(
      'UPDATE posts SET content = ? WHERE id = ?',
      [content, id],
    );
  }

  // Replaces the circle assignments for a post inside a transaction.
  // Clears existing post_circles rows, then inserts the new set.
  // Sets visibility to 'circles' if circleIds is non-empty, otherwise reverts to 'regular'.
  static async setCircles(postId, circleIds) {
    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute('DELETE FROM post_circles WHERE post_id = ?', [postId]);
      if (circleIds && circleIds.length > 0) {
        const sql = 'INSERT INTO post_circles (post_id, circle_id) VALUES ?';
        await connection.query(sql, [circleIds.map(cid => [postId, cid])]);
        await connection.execute("UPDATE posts SET visibility = 'circles' WHERE id = ?", [postId]);
      } else {
        await connection.execute("UPDATE posts SET visibility = 'regular' WHERE id = ?", [postId]);
      }
      await connection.commit();
    } catch (e) {
      await connection.rollback();
      throw e;
    } finally {
      connection.release();
    }
  }

  // Returns the home feed for the given user: their own posts plus posts from
  // accepted follows. Circle posts are included only when the viewer is a member
  // of the relevant circle. Returns up to 50 posts ordered by newest first.
  // Attaches media and circle badge data (name + id) to each post.
  static async getFeed(currentUserId) {
    const sql = `
      SELECT
        p.id,
        p.user_id,
        p.content,
        p.created_at,
        p.like_count,
        p.comment_count,
        p.visibility,
        u.username,
        u.avatar_url,
        EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN follows f ON p.user_id = f.following_id AND f.follower_id = ?
      WHERE
        (
          p.user_id = ?
          OR (f.status = 'accepted')
        )
        AND p.expires_at IS NULL
        AND (
            p.visibility = 'regular'
            OR (
                p.visibility = 'circles'
                AND (
                    p.user_id = ?
                    OR EXISTS (
                        SELECT 1
                        FROM post_circles pc
                        JOIN circle_members cm ON pc.circle_id = cm.circle_id
                        WHERE pc.post_id = p.id
                        AND cm.user_id = ?
                    )
                )
            )
        )
      ORDER BY p.created_at DESC
      LIMIT 50;
    `;

    const [posts] = await database.execute(sql, [
      currentUserId,
      currentUserId,
      currentUserId,
      currentUserId,
      currentUserId,
    ]);

    if (posts.length === 0) {
      return [];
    }

    const postIds = posts.map((p) => p.id);

    const [mediaRows] = await database.query(
      `SELECT * FROM post_media WHERE post_id IN (?) ORDER BY position ASC`,
      [postIds],
    );

    // Fetch circle names for all circles-visibility posts
    const circlesPostIds = posts.filter(p => p.visibility === 'circles').map(p => p.id);
    let circlesByPost = {};
    if (circlesPostIds.length > 0) {
      const [circleRows] = await database.query(
        `SELECT pc.post_id, c.id as circle_id, c.name as circle_name
         FROM post_circles pc
         JOIN circles c ON pc.circle_id = c.id
         WHERE pc.post_id IN (?)`,
        [circlesPostIds],
      );
      circleRows.forEach(row => {
        if (!circlesByPost[row.post_id]) circlesByPost[row.post_id] = [];
        circlesByPost[row.post_id].push({ id: row.circle_id, name: row.circle_name });
      });
    }

    posts.forEach((post) => {
      post.media = mediaRows
        .filter((m) => m.post_id === post.id)
        .map((m) => ({ ...m, media_url: m.url, media_type: m.type }));
      post.liked_by_me = Boolean(post.liked_by_me);
      post.circles = circlesByPost[post.id] || [];
    });

    return posts;
  }

  // Helper that fetches media rows for an array of posts in a single query
  // and maps them onto each post. Also normalises column names: url → media_url,
  // type → media_type. Returns an empty array if posts is empty.
  static async attachMedia(posts) {
    if (posts.length === 0) return [];
    const postIds = posts.map((p) => p.id);
    const [media] = await database.query(
      'SELECT * FROM post_media WHERE post_id IN (?) ORDER BY position ASC',
      [postIds],
    );
    return posts.map((p) => ({
      ...p,
      media: media
        .filter((m) => m.post_id === p.id)
        .map((m) => ({
          ...m,
          media_url: m.url, // Map 'url' to 'media_url'
          media_type: m.type, // Map 'type' to 'media_type'
        })),
      liked_by_me: Boolean(p.liked_by_me),
    }));
  }

  // Returns public (non-circle) posts for a user, ordered by newest first.
  // Optionally restricted to posts that have at least one media attachment.
  // Used by the profile page Posts and Media tabs.
  static async getPostsByUsername(targetUserId, viewerId, onlyMedia = false) {
    let mediaFilter = onlyMedia
      ? 'AND EXISTS (SELECT 1 FROM post_media WHERE post_id = p.id)'
      : '';

    const sql = `
      SELECT p.*, u.username, u.avatar_url,
      EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.user_id = ? 
      AND p.visibility != 'circles' 
      AND p.expires_at IS NULL
      ${mediaFilter}
      ORDER BY p.created_at DESC
    `;
    const [rows] = await database.execute(sql, [viewerId, targetUserId]);
    return this.attachMedia(rows);
  }

  // Returns all posts liked by the target user, ordered by when they were liked.
  // Used by the profile page Liked tab.
  static async getLikedPostsByUsername(targetUserId, viewerId) {
    const sql = `
      SELECT p.*, u.username, u.avatar_url, 1 as liked_by_me
      FROM posts p
      JOIN users u ON p.user_id = u.id
      JOIN likes l ON p.id = l.post_id
      WHERE l.user_id = ? AND p.expires_at IS NULL
      ORDER BY l.created_at DESC
    `;
    const [rows] = await database.execute(sql, [targetUserId]);
    return this.attachMedia(rows);
  }

  // Returns posts tagged with the given hashtag, filtered by visibility rules:
  // - Public accounts: always visible.
  // - Private accounts: only visible if the viewer has an accepted follow.
  // - Circle posts: always excluded from hashtag results.
  // Returns up to 50 posts ordered by newest first.
  static async getByHashtag(tag, viewerId) {
    const sql = `
      SELECT DISTINCT
        p.id, p.content, p.created_at, p.like_count, p.comment_count, p.visibility,
        u.username, u.avatar_url, u.is_private, u.id as user_id,
        EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
      FROM posts p
      JOIN users u ON p.user_id = u.id
      JOIN post_hashtags ph ON p.id = ph.post_id
      JOIN hashtags h ON ph.hashtag_id = h.id
      WHERE h.tag = ?
        AND p.expires_at IS NULL
        AND p.visibility != 'circles'
        AND (
          u.is_private = 0
          OR p.user_id = ?
          OR EXISTS (
            SELECT 1 FROM follows f
            WHERE f.follower_id = ? AND f.following_id = u.id AND f.status = 'accepted'
          )
        )
      ORDER BY p.created_at DESC
      LIMIT 50
    `;
    const [rows] = await database.execute(sql, [viewerId, tag.replace(/^#/, '').toLowerCase(), viewerId, viewerId]);
    return this.attachMedia(rows);
  }

  // Returns circle-visibility posts for a user's profile.
  // If viewing own profile: returns all circle posts.
  // If viewing another user: returns only posts from circles the viewer belongs to.
  static async getCirclePostsByUsername(targetUserId, viewerId) {
    const isOwnProfile = targetUserId === viewerId;

    const sql = `
      SELECT DISTINCT p.*, u.username, u.avatar_url,
      EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
      FROM posts p
      JOIN users u ON p.user_id = u.id
      JOIN post_circles pc ON p.id = pc.post_id
      WHERE p.user_id = ?
      AND p.visibility = 'circles'
      ${!isOwnProfile ? `AND pc.circle_id IN (SELECT circle_id FROM circle_members WHERE user_id = ?)` : ''}
      ORDER BY p.created_at DESC
    `;

    const params = isOwnProfile
      ? [viewerId, targetUserId]
      : [viewerId, targetUserId, viewerId];
    const [rows] = await database.execute(sql, params);
    const posts = await this.attachMedia(rows);

    if (posts.length === 0) return posts;

    // Attach circle names to each post (same pattern as getFeed)
    const postIds = posts.map(p => p.id);
    const [circleRows] = await database.query(
      `SELECT pc.post_id, c.id AS circle_id, c.name AS circle_name
       FROM post_circles pc
       JOIN circles c ON pc.circle_id = c.id
       WHERE pc.post_id IN (?)`,
      [postIds],
    );
    const circlesByPost = {};
    circleRows.forEach(row => {
      if (!circlesByPost[row.post_id]) circlesByPost[row.post_id] = [];
      circlesByPost[row.post_id].push({ id: row.circle_id, name: row.circle_name });
    });
    posts.forEach(p => { p.circles = circlesByPost[p.id] || []; });

    return posts;
  }
}

module.exports = Post;
