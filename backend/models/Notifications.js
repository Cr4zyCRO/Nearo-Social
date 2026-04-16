const database = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class Notification {
  // Returns the 50 most recent notifications for the recipient, newest first.
  // Joins to users for sender info and to posts for a short content preview.
  static async getAll(recipientId) {
    const [rows] = await database.query(
      `SELECT
        n.id, n.type, n.seen, n.created_at,
        n.post_id, n.comment_id,
        n.sender_id,
        u.username   AS sender_username,
        u.avatar_url AS sender_avatar_url,
        LEFT(p.content, 80) AS post_content
       FROM notifications n
       LEFT JOIN users u ON u.id = n.sender_id
       LEFT JOIN posts p ON p.id = n.post_id
       WHERE n.recipient_id = ?
       ORDER BY n.created_at DESC
       LIMIT 50`,
      [recipientId]
    );
    return rows;
  }

  // Returns the number of unseen notifications for the recipient.
  static async getUnreadCount(recipientId) {
    const [[{ count }]] = await database.query(
      `SELECT COUNT(*) AS count 
       FROM notifications 
       WHERE recipient_id = ? AND seen = 0`,
      [recipientId]
    );
    return count;
  }

  // Marks a single notification as seen. The recipient_id check ensures users can
  // only mark their own notifications. Returns true if a row was updated.
  static async markAsSeen(notificationId, recipientId) {
    const [result] = await database.query(
      `UPDATE notifications SET seen = 1 
       WHERE id = ? AND recipient_id = ?`,
      [notificationId, recipientId]
    );
    return result.affectedRows > 0;
  }

  // Marks all unseen notifications as seen for the recipient in a single UPDATE.
  // Returns the number of rows affected.
  static async markAllAsSeen(recipientId) {
    const [result] = await database.query(
      `UPDATE notifications SET seen = 1 
       WHERE recipient_id = ? AND seen = 0`,
      [recipientId]
    );
    return result.affectedRows;
  }

  // Inserts a new notification row. Silently skips self-notifications (recipient === sender).
  // Returns the new notification's id on success.
  static async create(recipientId, senderId, type, postId = null, commentId = null) {
    if (recipientId === senderId) return; // never notify yourself

    const id = uuidv4();
    await database.query(
      `INSERT INTO notifications (id, recipient_id, sender_id, type, post_id, comment_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, recipientId, senderId, type, postId, commentId]
    );
    return id;
  }
}

module.exports = Notification;