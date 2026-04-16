const database = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class Circles {
  // Inserts a new circle row owned by the given user and returns the new circle object.
  static async create(ownerId, name) {
    const id = uuidv4();
    const sql = `INSERT INTO circles (id, owner_id, name) VALUES (?, ?, ?)`;
    await database.execute(sql, [id, ownerId, name]);
    return { id, owner_id: ownerId, name };
  }

  // Adds a user to a circle. Uses INSERT IGNORE so re-adding an existing member is a no-op.
  static async addMember(circleId, userId) {
    const sql = `INSERT IGNORE INTO circle_members (circle_id, user_id) VALUES (?, ?)`;
    const [result] = await database.execute(sql, [circleId, userId]);
    return result.affectedRows > 0;
  }

  // Removes a user from a circle. Returns true if a row was deleted.
  static async removeMember(circleId, userId) {
    const sql = `DELETE FROM circle_members WHERE circle_id = ? AND user_id = ?`;
    const [result] = await database.execute(sql, [circleId, userId]);
    return result.affectedRows > 0;
  }

  // Deletes a circle only if the caller is the owner (owner_id check in WHERE clause).
  // Returns true if the circle was deleted, false if not found or unauthorized.
  static async delete(circleId, ownerId) {
    const sql = `DELETE FROM circles WHERE id = ? AND owner_id = ?`;
    const [result] = await database.execute(sql, [circleId, ownerId]);
    return result.affectedRows > 0;
  }

  // Checks whether the given user owns the given circle. Returns a boolean.
  static async isOwner(circleId, userId) {
    const [rows] = await database.execute(
      'SELECT 1 FROM circles WHERE id = ? AND owner_id = ?',
      [circleId, userId],
    );
    return rows.length > 0;
  }

  // Returns true if viewerId is a member of any circle owned by targetUsername.
  // Used to determine whether circle-gated profile content should be shown.
  static async checkSharedCircle(viewerId, targetUsername) {
    const sql = `
      SELECT 1 FROM circle_members cm
      JOIN circles c ON cm.circle_id = c.id
      JOIN users u ON c.owner_id = u.id
      WHERE cm.user_id = ? AND u.username = ?
      LIMIT 1
    `;
    const [rows] = await database.execute(sql, [viewerId, targetUsername]);
    return rows.length > 0;
  }

  // Returns all circles created by the given owner, ordered alphabetically by name.
  static async getByOwner(ownerId) {
    const sql = `
    SELECT *
    FROM circles 
    WHERE owner_id = ?
    ORDER BY name ASC
  `;
    const [rows] = await database.execute(sql, [ownerId]);
    return rows;
  }

  // Returns all circles owned by the user with their full member list.
  // Performs a single JOIN query and groups the flat rows into a nested
  // { id, name, members: [] } structure in application code.
  static async getWithMembers(ownerId) {
    const [rows] = await database.query(
      `SELECT c.id, c.name,
              u.id AS user_id, u.username, u.avatar_url, u.first_name, u.last_name
      FROM circles c
      LEFT JOIN circle_members cm ON cm.circle_id = c.id
      LEFT JOIN users u ON u.id = cm.user_id
      WHERE c.owner_id = ?
      ORDER BY c.name ASC`,
      [ownerId]
    );

    // Group flat rows into { id, name, members: [] } shape
    const map = new Map();
    for (const row of rows) {
      if (!map.has(row.id)) {
        map.set(row.id, { id: row.id, name: row.name, members: [] });
      }
      if (row.user_id) {
        map.get(row.id).members.push({
          id: row.user_id,
          username: row.username,
          avatar_url: row.avatar_url,
          first_name: row.first_name,
          last_name: row.last_name,
        });
      }
    }
    return [...map.values()];
  }

}

module.exports = Circles;
