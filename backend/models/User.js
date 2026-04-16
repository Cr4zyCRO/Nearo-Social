const database = require('../config/database');

class User {
  constructor(user) {
    this.id = user.id;
    this.username = user.username;
    this.email = user.email;
    this.password_hash = user.password_hash;
    this.role = user.role || 'user';
    this.first_name = user.first_name;
    this.last_name = user.last_name;
    this.google_id = user.google_id || null;
    this.apple_id = user.apple_id || null;

    // Handled by DB defaults
    this.follower_count = user.follower_count || 0;
    this.following_count = user.following_count || 0;
    this.post_count = user.post_count || 0;
    this.bio = user.bio || null;
    this.avatar_url = user.avatar_url || null;
    this.is_private = user.is_private || 0;
    this.created_at = user.created_at;
    this.updated_at = user.updated_at;
  }

  // Searches for users whose username, first name, or last name starts with the query.
  // Excludes the searching user from results. Returns up to 10 matches.
  static async search(query, currentUserId) {
    const sql = `
      SELECT id, username, first_name, last_name, avatar_url 
      FROM users 
      WHERE (username LIKE ? OR first_name LIKE ? OR last_name LIKE ?)
      AND id != ?
      LIMIT 10
    `;
    const searchTerm = `${query}%`;
    const [rows] = await database.execute(sql, [
      searchTerm,
      searchTerm,
      searchTerm,
      currentUserId,
    ]);
    return rows;
  }

  // Returns a lightweight profile snapshot by username.
  // NOTE: superseded by the second getPersonalProfile definition below which
  // computes post_count live from the posts table. This definition is shadowed
  // at runtime and kept only for reference.
  static async getPersonalProfile(username) {
    const [rows] = await database.execute(
      `SELECT username, first_name, last_name, bio, avatar_url, follower_count, following_count, post_count, is_private
       FROM users WHERE username = ?`,
      [username],
    );
    return rows[0] ? new User(rows[0]) : null;
  }

  // Returns just the UUID for a given username, or null if not found.
  // Used throughout the codebase to resolve a username param to an ID.
  static async findIdByUsername(username) {
    const [rows] = await database.execute(
      'SELECT id FROM users WHERE username = ?',
      [username],
    );
    return rows[0] ? rows[0].id : null;
  }

  // Returns all posts for a user including media, ordered by newest first.
  // Includes liked_by_me flag for the viewer. Circle posts are not filtered here.
  static async getPosts(targetUserId, viewerId) {
    const sql = `
      SELECT p.*, u.username, u.avatar_url,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.user_id = ? AND p.expires_at IS NULL
      ORDER BY p.created_at DESC
    `;
    const [posts] = await database.execute(sql, [viewerId, targetUserId]);

    if (posts.length === 0) return [];

    const postIds = posts.map((p) => p.id);
    const [media] = await database.query(
      'SELECT * FROM post_media WHERE post_id IN (?)',
      [postIds],
    );

    return posts.map((p) => ({
      ...p,
      media: media.filter((m) => m.post_id === p.id),
      liked_by_me: Boolean(p.liked_by_me),
    }));
  }

  // Inserts a new user row. password_hash may be null for OAuth accounts.
  // google_id may be null for email/password accounts.
  static async create({
    id,
    username,
    email,
    password_hash,
    first_name,
    last_name,
    google_id,
  }) {
    const sql = `
            INSERT INTO users (
                id, username, email, password_hash, first_name, last_name, google_id 
            ) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;

    await database.execute(sql, [
      id,
      username,
      email,
      password_hash || null,
      first_name,
      last_name,
      google_id || null,
    ]);
  }

  // Finds a user by their email address. Returns a User instance or null.
  static async findByEmail(email) {
    const [rows] = await database.execute(
      'SELECT * FROM users WHERE email = ?',
      [email],
    );
    return rows[0] ? new User(rows[0]) : null;
  }

  // Checks if a username is already taken. Returns the existing User if taken, null otherwise.
  // Used during registration to prevent duplicate usernames.
  static async ensureUniqueUsername(username) {
    const [rows] = await database.execute(
      'SELECT * FROM users WHERE username = ?',
      [username],
    );
    return rows[0] ? new User(rows[0]) : null;
  }

  // Returns a user's full profile by username with a live-computed post_count
  // (counted from the posts table, excluding expired posts). This overrides the
  // earlier getPersonalProfile definition and is the active one at runtime.
  static async getPersonalProfile(username) {
    const [rows] = await database.execute(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.bio, u.avatar_url,
              u.follower_count, u.following_count, u.is_private,
              COUNT(p.id) AS post_count
       FROM users u
       LEFT JOIN posts p ON p.user_id = u.id AND p.expires_at IS NULL
       WHERE u.username = ?
       GROUP BY u.id`,
      [username],
    );
    return rows[0] ? new User(rows[0]) : null;
  }

  // Creates a follow relationship. If the target account is private, the status
  // is set to 'pending'; otherwise it is immediately 'accepted' and both
  // follower_count and following_count are incremented. Returns the resulting status.
  static async follow(followerId, targetId) {
    const [target] = await database.execute(
      'SELECT is_private FROM users WHERE id = ?',
      [targetId],
    );
    if (!target[0]) throw new Error('User not found');

    const status = target[0].is_private ? 'pending' : 'accepted';

    const sql = `
      INSERT INTO follows (follower_id, following_id, status) 
      VALUES (?, ?, ?)
    `;
    await database.execute(sql, [followerId, targetId, status]);

    if (status === 'accepted') {
      await database.execute(
        'UPDATE users SET following_count = following_count + 1 WHERE id = ?',
        [followerId],
      );
      await database.execute(
        'UPDATE users SET follower_count = follower_count + 1 WHERE id = ?',
        [targetId],
      );
    }
    return status;
  }

  // Removes the follow row and, if it was an accepted follow, decrements both
  // follower_count and following_count for the respective users.
  static async unfollow(followerId, targetId) {
    const sql =
      'DELETE FROM follows WHERE follower_id = ? AND following_id = ?';
    const [result] = await database.execute(sql, [followerId, targetId]);

    if (result.affectedRows > 0) {
      await database.execute(
        'UPDATE users SET following_count = following_count - 1 WHERE id = ?',
        [followerId],
      );
      await database.execute(
        'UPDATE users SET follower_count = follower_count - 1 WHERE id = ?',
        [targetId],
      );
    }
  }

  // Links a Google account to an existing email/password user.
  // Called during Google OAuth when an account with the same email already exists.
  static async updateGoogleId(email, googleId) {
    await database.execute('UPDATE users SET google_id = ? WHERE email = ?', [
      googleId,
      email,
    ]);
  }

  // Finds a user by their Google OAuth subject ID. Returns a User instance or null.
  static async findByGoogleId(googleId) {
    const [rows] = await database.execute(
      'SELECT * FROM users WHERE google_id = ?',
      [googleId],
    );
    return rows[0] ? new User(rows[0]) : null;
  }

  // Returns up to 20 random user suggestions for the "People you may know" carousel.
  // Excludes the current user and anyone they already follow or have a pending request to.
  // Includes a follows_me flag so the frontend can show "Follow Back" where applicable.
  static async getSuggestions(currentUserId) {
    const sql = `
    SELECT 
      u.id, 
      u.username, 
      u.first_name, 
      u.last_name, 
      u.avatar_url,
      -- Check if they follow me (for "Follow Back" logic)
      EXISTS(
        SELECT 1 FROM follows 
        WHERE follower_id = u.id AND following_id = ? AND status = 'accepted'
      ) as follows_me
    FROM users u
    WHERE u.id != ? -- Don't suggest myself
    AND NOT EXISTS (
      -- Exclude people I already follow or have a pending request to
      SELECT 1 FROM follows 
      WHERE follower_id = ? AND following_id = u.id
    )
    ORDER BY RAND()
    LIMIT 20
  `;

    const [rows] = await database.execute(sql, [
      currentUserId,
      currentUserId,
      currentUserId,
    ]);
    return rows;
  }

  // Returns posts for a user's profile filtered by the active tab.
  // 'all'     — all public posts (no circle posts unless own profile).
  // 'media'   — only posts with at least one media attachment.
  // 'circles' — circle-gated posts (all if own profile, else shared circles only).
  // 'liked'   — delegates to getLikedPosts (own profile only).
  static async getPostsByTab(targetUserId, viewerId, tab = 'all') {
    const isOwnProfile = targetUserId === viewerId;
    let whereClause = '';
    let params = [viewerId, targetUserId];

    switch (tab) {
      case 'media':
        // Filters for posts that have associated media entries
        whereClause = `AND p.expires_at IS NULL AND EXISTS (SELECT 1 FROM post_media WHERE post_id = p.id)`;
        if (!isOwnProfile) whereClause += ` AND p.circle_id IS NULL`;
        break;

      case 'circles':
        if (isOwnProfile) {
          // Own profile: Show all my circle posts
          whereClause = `AND p.circle_id IS NOT NULL`;
        } else {
          // Other profile: Show only circle posts where viewer and target are in the same circle
          whereClause = `AND p.circle_id IN (
          SELECT circle_id FROM circle_members WHERE user_id = ?
        )`;
          params.push(viewerId); // Add viewerId for the circle membership check
        }
        break;

      case 'liked':
        // Only applicable for own profile based on your requirements
        if (!isOwnProfile) return [];
        return await this.getLikedPosts(viewerId);

      case 'all':
      default:
        whereClause = `AND p.expires_at IS NULL`;
        // If not own profile, hide circle posts from the main feed
        if (!isOwnProfile) whereClause += ` AND p.circle_id IS NULL`;
        break;
    }

    const sql = `
    SELECT p.*, u.username, u.avatar_url,
    (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
    FROM posts p
    JOIN users u ON p.user_id = u.id
    WHERE p.user_id = ? ${whereClause}
    ORDER BY p.created_at DESC
  `;

    const [posts] = await database.execute(sql, params);

    // Reuse your media attachment logic
    if (posts.length === 0) return [];
    const postIds = posts.map((p) => p.id);
    const [media] = await database.query(
      'SELECT * FROM post_media WHERE post_id IN (?)',
      [postIds],
    );

    return posts.map((p) => ({
      ...p,
      media: media.filter((m) => m.post_id === p.id),
      liked_by_me: Boolean(p.liked_by_me),
    }));
  }

  // Returns all posts liked by the user, ordered by when they were liked.
  // Media is attached via a separate batch query.
  static async getLikedPosts(userId) {
    const sql = `
    SELECT p.*, u.username, u.avatar_url, 1 as liked_by_me
    FROM posts p
    JOIN users u ON p.user_id = u.id
    JOIN likes l ON p.id = l.post_id
    WHERE l.user_id = ? AND p.expires_at IS NULL
    ORDER BY l.created_at DESC
  `;
    const [posts] = await database.execute(sql, [userId]);

    if (posts.length === 0) return [];

    const postIds = posts.map((p) => p.id);
    const [media] = await database.query(
      'SELECT * FROM post_media WHERE post_id IN (?)',
      [postIds],
    );

    return posts.map((p) => ({
      ...p,
      media: media.filter((m) => m.post_id === p.id),
      liked_by_me: true,
    }));
  }

  // Updates editable profile fields for a user and sets updated_at to NOW().
  // Returns true if the row was updated.
  static async updateProfile(userId, { first_name, last_name, bio, username, is_private }) {
    const [result] = await database.query(
      `UPDATE users
     SET first_name = ?, last_name = ?, bio = ?, username = ?, is_private = ?, updated_at = NOW()
     WHERE id = ?`,
      [first_name, last_name, bio, username, is_private ? 1 : 0, userId],
    );
    return result.affectedRows > 0;
  }

  // Saves the avatar URL (relative path under /uploads/) for the given user.
  static async updateAvatar(userId, avatarUrl) {
    await database.query(`UPDATE users SET avatar_url = ? WHERE id = ?`, [
      avatarUrl,
      userId,
    ]);
  }

  // Checks if a username is already in use by any user other than excludeUserId.
  // Used during profile update to allow a user to keep their current username.
  static async isUsernameTaken(username, excludeUserId) {
    const [[row]] = await database.query(
      `SELECT id FROM users WHERE username = ? AND id != ?`,
      [username, excludeUserId],
    );
    return !!row;
  }

  // Returns the follow status from viewer to target: null | 'pending' | 'accepted'.
  static async getFollowStatus(viewerId, targetId) {
    const [[row]] = await database.query(
      `SELECT status FROM follows
     WHERE follower_id = ? AND following_id = ?`,
      [viewerId, targetId],
    );
    return row?.status ?? null; // null = not following, 'pending', 'accepted'
  }

  // Returns follow status in both directions between viewer and target.
  // outgoing: viewer→target (null | 'pending' | 'accepted')
  // incoming: target→viewer (null | 'pending' | 'accepted')
  // Used by ProfilePage to render the correct button state and incoming request UI.
  static async getFollowStatusBoth(viewerId, targetId) {
    const [[outgoing]] = await database.query(
      `SELECT status FROM follows WHERE follower_id = ? AND following_id = ?`,
      [viewerId, targetId],
    );
    const [[incoming]] = await database.query(
      `SELECT status FROM follows WHERE follower_id = ? AND following_id = ?`,
      [targetId, viewerId],
    );
    return {
      outgoing: outgoing?.status ?? null,
      incoming: incoming?.status ?? null,
    };
  }
}

module.exports = User;
