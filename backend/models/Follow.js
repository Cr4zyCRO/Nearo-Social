const database = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class Follow {
  // Returns users who follow the given user but are NOT followed back.
  // These are "one-way followers" — the intersection with mutual followers is excluded.
  static async getFollowers(userId) {
    const [rows] = await database.query(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar_url, u.bio
       FROM users u
       JOIN follows f ON u.id = f.follower_id
       WHERE f.following_id = ? AND f.status = 'accepted'
       AND NOT EXISTS (
         SELECT 1 FROM follows f2 
         WHERE f2.follower_id = ? -- Me
           AND f2.following_id = u.id -- Them
           AND f2.status = 'accepted'
       )
       ORDER BY f.created_at DESC`,
      [userId, userId],
    );
    return rows;
  }

  // Returns users that the given user follows but who do NOT follow back.
  // These are "one-way following" — mutual followers are excluded.
  static async getFollowing(userId) {
    const [rows] = await database.query(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar_url, u.bio
       FROM users u
       JOIN follows f ON u.id = f.following_id
       WHERE f.follower_id = ? AND f.status = 'accepted'
       AND NOT EXISTS (
         SELECT 1 FROM follows f2 
         WHERE f2.follower_id = u.id -- Them
           AND f2.following_id = ? -- Me
           AND f2.status = 'accepted'
       )
       ORDER BY f.created_at DESC`,
      [userId, userId],
    );
    return rows;
  }

  // Returns mutual friends — users that the given user follows AND who follow back.
  // Optionally filters by a search string matching username, first name, or last name.
  static async getMutuals(userId, search = null) {
    const params = [userId, userId];
    let searchClause = '';
    if (search) {
      searchClause = `AND (u.username LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?)`;
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    const [rows] = await database.query(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar_url, u.bio
       FROM users u
       WHERE u.id IN (
         SELECT f1.following_id
         FROM follows f1
         INNER JOIN follows f2 ON f1.following_id = f2.follower_id
         WHERE f1.follower_id = ?
           AND f2.following_id = ?
           AND f1.status = 'accepted'
           AND f2.status = 'accepted'
       )
       ${searchClause}
       LIMIT 20`,
      params,
    );
    return rows;
  }

  // Returns all pending inbound follow requests for the given user,
  // ordered by most recent first. Includes basic profile info of the requester.
  static async getFriendRequests(userId) {
    const [rows] = await database.query(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar_url, u.bio, f.created_at
       FROM users u
       JOIN follows f ON u.id = f.follower_id
       WHERE f.following_id = ? AND f.status = 'pending'
       ORDER BY f.created_at DESC`,
      [userId],
    );
    return rows;
  }
}

module.exports = Follow;
