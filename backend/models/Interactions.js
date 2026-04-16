const database = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class Interactions {
  // Atomically toggles a like on a post inside a transaction.
  // If a like already exists it is deleted and like_count is decremented;
  // otherwise a new like is inserted and like_count is incremented.
  // Returns true if the post is now liked, false if the like was removed.
  static async toggleLike(user_id, post_id) {
    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();

      const [exists] = await connection.execute(
        'SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?',
        [user_id, post_id],
      );

      let isLiked = false;

      if (exists.length > 0) {
        await connection.execute('DELETE FROM likes WHERE id = ?', [
          exists[0].id,
        ]);

        await connection.execute(
          'UPDATE posts SET like_count = GREATEST(like_count - 1, 0) WHERE id = ?',
          [post_id],
        );

        isLiked = false;
      } else {
        const likeId = uuidv4();
        await connection.execute(
          'INSERT INTO likes (id, user_id, post_id) VALUES (?, ?, ?)',
          [likeId, user_id, post_id],
        );

        await connection.execute(
          'UPDATE posts SET like_count = like_count + 1 WHERE id = ?',
          [post_id],
        );
        isLiked = true;
      }

      await connection.commit();
      return isLiked;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Inserts a new comment row and increments the post's comment_count in a transaction.
  // Supports threaded replies via optional parent_id.
  // Returns the full comment object including the commenter's username, avatar,
  // and parent username (for reply attribution).
  static async createComment(user_Id, post_Id, content, parent_id = null) {
    const connection = await database.getConnection();

    try {
      await connection.beginTransaction();
      const commentId = uuidv4();

      await connection.execute(
        'INSERT INTO comments (id, post_id, user_id, content, parent_comment_id) VALUES (?, ?, ?, ?, ?)',
        [commentId, post_Id, user_Id, content, parent_id || null],
      );

      await connection.execute(
        'UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?',
        [post_Id],
      );

      await connection.commit();

      const [newComment] = await database.execute(
        `SELECT c.id, c.post_id, c.user_id, c.content, c.created_at,
                c.parent_comment_id AS parent_id,
                u.username, u.avatar_url,
                pu.username AS parent_username
         FROM comments c
         JOIN users u ON c.user_id = u.id
         LEFT JOIN comments pc ON c.parent_comment_id = pc.id
         LEFT JOIN users pu ON pc.user_id = pu.id
         WHERE c.id = ?`,
        [commentId],
      );

      return newComment[0];
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Fetches a single comment by ID. Returns the comment row including user_id and post_id.
  static async getCommentById(commentId) {
    const [rows] = await database.execute(
      'SELECT id, post_id, user_id, parent_comment_id FROM comments WHERE id = ?',
      [commentId],
    );
    return rows[0] || null;
  }

  // Inserts a notification row. Silently skips if recipient and sender are the same user
  // to avoid self-notifications. Used by postController for NEW_POST_FROM_FOLLOWED events.
  static async createNotification(recipientId, senderId, type, postId = null) {
    if (recipientId === senderId) return;

    const id = uuidv4();
    const sql = `
      INSERT INTO notifications (id, recipient_id, sender_id, type, post_id)
      VALUES (?, ?, ?, ?, ?)
    `;
    await database.execute(sql, [id, recipientId, senderId, type, postId]);
  }

  // Returns all comments for a post in chronological order.
  // Joins to users for avatar/username and to parent comments for reply attribution.
  // Includes per-comment like counts and whether the viewer has liked each comment.
  static async getComments(post_Id, viewerId) {
    const [rows] = await database.execute(
      `SELECT c.id, c.post_id, c.user_id, c.content, c.created_at,
              c.parent_comment_id AS parent_id,
              u.username, u.avatar_url,
              pu.username AS parent_username,
              COUNT(l.id) AS like_count,
              MAX(CASE WHEN l.user_id = ? THEN 1 ELSE 0 END) AS liked_by_me
        FROM comments c
        JOIN users u ON c.user_id = u.id
        LEFT JOIN comments pc ON c.parent_comment_id = pc.id
        LEFT JOIN users pu ON pc.user_id = pu.id
        LEFT JOIN likes l ON l.comment_id = c.id
        WHERE c.post_id = ?
        GROUP BY c.id, c.post_id, c.user_id, c.content, c.created_at,
                 c.parent_comment_id, u.username, u.avatar_url, pu.username
        ORDER BY c.created_at ASC`,
      [viewerId, post_Id],
    );
    return rows.map(r => ({ ...r, liked_by_me: Boolean(r.liked_by_me) }));
  }

  // --- Hashtag Methods ---

  /**
   * Processes an array of tags for a specific post.
   * Creates new tags, updates usage counts, and links them to the post.
   */
  static async processHashtags(postId, tags) {
    if (!tags || tags.length === 0) return;

    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();

      for (let tag of tags) {
        // Remove '#' if present and convert to lowercase for consistency
        const cleanTag = tag.replace(/^#/, '').toLowerCase();
        const hashtagId = uuidv4();

        // 1. Insert tag if it doesn't exist, or increment usage_count if it does
        await connection.execute(
          `INSERT INTO hashtags (id, tag, usage_count) 
           VALUES (?, ?, 1) 
           ON DUPLICATE KEY UPDATE usage_count = usage_count + 1`,
          [hashtagId, cleanTag],
        );

        // 2. Get the actual ID of the hashtag (since the one we generated
        // might not be used if the tag already existed)
        const [rows] = await connection.execute(
          'SELECT id FROM hashtags WHERE tag = ?',
          [cleanTag],
        );
        const actualHashtagId = rows[0].id;

        // 3. Link the post to the hashtag
        await connection.execute(
          'INSERT IGNORE INTO post_hashtags (post_id, hashtag_id) VALUES (?, ?)',
          [postId, actualHashtagId],
        );
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * Gets all hashtags associated with a specific post
   */
  static async getPostHashtags(postId) {
    const [rows] = await database.execute(
      `SELECT h.tag 
       FROM hashtags h
       JOIN post_hashtags ph ON h.id = ph.hashtag_id
       WHERE ph.post_id = ?`,
      [postId],
    );
    return rows.map((r) => r.tag);
  }

  /**
   * Gets trending hashtags based on usage count
   */
  static async getTrendingHashtags(limit = 10) {
    const [rows] = await database.execute(
      'SELECT tag, usage_count FROM hashtags ORDER BY usage_count DESC LIMIT ?',
      [limit],
    );
    return rows;
  }

  // Searches hashtags by prefix and returns the top 6 matches ordered by usage count.
  // Used by the create post autocomplete dropdown.
  static async searchHashtags(query) {
    const sql = `
    SELECT tag, usage_count 
    FROM hashtags 
    WHERE tag LIKE ? 
    ORDER BY usage_count DESC 
    LIMIT 6
  `;
    const [rows] = await database.execute(sql, [`${query}%`]);
    return rows;
  }

  // Deletes a comment and all its replies if the caller is the comment author
  // or the post owner. Decrements the post's comment_count by the total number
  // of rows removed (comment + replies). Returns false if unauthorized or not found.
  static async deleteComment(commentId, userId) {
    // Allow delete only if user owns the comment OR owns the post
    const [rows] = await database.execute(
      `SELECT c.user_id, c.post_id, p.user_id AS post_owner_id
       FROM comments c JOIN posts p ON c.post_id = p.id
       WHERE c.id = ?`,
      [commentId],
    );
    if (!rows[0]) return false;
    const { user_id, post_owner_id, post_id } = rows[0];
    if (user_id !== userId && post_owner_id !== userId) return false;

    // Count how many rows will be deleted (comment + its replies)
    const [replyCount] = await database.execute(
      'SELECT COUNT(*) AS cnt FROM comments WHERE parent_comment_id = ?',
      [commentId],
    );
    const deletedCount = 1 + (replyCount[0]?.cnt || 0);

    await database.execute('DELETE FROM comments WHERE id = ?', [commentId]);
    // Also delete child replies
    await database.execute('DELETE FROM comments WHERE parent_comment_id = ?', [commentId]);

    // Decrement comment_count on the post
    await database.execute(
      'UPDATE posts SET comment_count = GREATEST(comment_count - ?, 0) WHERE id = ?',
      [deletedCount, post_id],
    );

    return true;
  }

  // Toggles a like on a comment. Inserts a like row if none exists, otherwise deletes it.
  // Returns true if the comment is now liked, false if the like was removed.
  static async toggleCommentLike(userId, commentId) {
    const [exists] = await database.execute(
      'SELECT id FROM likes WHERE user_id = ? AND comment_id = ?',
      [userId, commentId],
    );
    if (exists.length > 0) {
      await database.execute('DELETE FROM likes WHERE user_id = ? AND comment_id = ?', [userId, commentId]);
      return false;
    }
    await database.execute(
      'INSERT INTO likes (id, user_id, comment_id) VALUES (?, ?, ?)',
      [require('uuid').v4(), userId, commentId],
    );
    return true;
  }

  // Accepts a pending follow request inside a transaction:
  // 1. Updates the follows row from 'pending' to 'accepted'.
  // 2. Increments follower_count for the acceptor and following_count for the requester.
  // 3. Mutates the original FOLLOW_REQUEST notification to FOLLOW_REQUEST_ACCEPTED
  //    so the UI shows the correct resolved state after a page refresh.
  // 4. Creates a FOLLOW_ACCEPTED notification for the requester.
  static async acceptRequest(myUserId, requesterId) {
    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Update the follow status
      const [updateResult] = await connection.query(
        `UPDATE follows 
         SET status = 'accepted' 
         WHERE follower_id = ? AND following_id = ? AND status = 'pending'`,
        [requesterId, myUserId],
      );

      if (updateResult.affectedRows === 0) {
        throw new Error('No pending request found');
      }

      // 2. Update the follower/following counts
      await connection.query(
        `UPDATE users SET follower_count = follower_count + 1 WHERE id = ?`,
        [myUserId],
      );
      await connection.query(
        `UPDATE users SET following_count = following_count + 1 WHERE id = ?`,
        [requesterId],
      );

      // 3. Delete the original FOLLOW_REQUEST notification
      await connection.query(
        `DELETE FROM notifications
         WHERE recipient_id = ? AND sender_id = ? AND type = 'FOLLOW_REQUEST'`,
        [myUserId, requesterId],
      );

      // 4. Create a notification for the person who requested to follow you
      const notificationId = uuidv4();
      await connection.query(
        `INSERT INTO notifications (id, recipient_id, type, sender_id)
         VALUES (?, ?, 'FOLLOW_ACCEPTED', ?)`,
        [notificationId, requesterId, myUserId],
      );

      // Commit the transaction
      await connection.commit();
      return { success: true, message: 'Follow request accepted' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Declines a pending follow request by deleting the follows row.
  // Mutates the original FOLLOW_REQUEST notification to FOLLOW_REQUEST_DECLINED
  // so the UI shows the correct resolved state after a page refresh.
  static async declineRequest(myUserId, requesterID) {
    // Declines are simpler, you just delete the pending row
    try {
      const [result] = await database.query(
        `DELETE f FROM follows f
         JOIN users u ON u.id = f.follower_id
         WHERE u.id = ? AND f.following_id = ? AND f.status = 'pending'`,
        [requesterID, myUserId],
      );

      if (result.affectedRows === 0) {
        throw new Error("No pending request found or user doesn't exist");
      }

      // Delete the original FOLLOW_REQUEST notification
      await database.query(
        `DELETE FROM notifications
         WHERE recipient_id = ? AND sender_id = ? AND type = 'FOLLOW_REQUEST'`,
        [myUserId, requesterID],
      );

      return { success: true, message: 'Follow request declined' };
    } catch (error) {
      throw error;
    }
  }
}

module.exports = Interactions;
