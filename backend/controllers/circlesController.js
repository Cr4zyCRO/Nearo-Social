const Circle = require('../models/Circles');

// Creates a new circle owned by the authenticated user.
// Optionally accepts an array of member user IDs in the request body to add immediately.
// Returns the newly created circle object with 201.
exports.createCircle = async (req, res) => {
  try {
    const { name, members } = req.body;
    if (!name) return res.status(400).json({ error: 'Circle name is required' });

    const circle = await Circle.create(req.user.id, name);

    // Add members if provided during creation
    if (members && members.length > 0) {
      await Promise.all(members.map(userId => Circle.addMember(circle.id, userId)));
    }

    res.status(201).json(circle);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create circle' });
  }
};

// Adds a user to an existing circle. Only the circle's owner may add members.
// Returns 403 if the requester is not the owner, 400 if user_id is missing.
exports.addMember = async (req, res) => {
  try {
    const { id: circleId } = req.params;
    const { user_id } = req.body;

    if (!user_id) return res.status(400).json({ error: 'user_id is required' });

    const isOwner = await Circle.isOwner(circleId, req.user.id);
    if (!isOwner) return res.status(403).json({ error: 'Unauthorized' });

    await Circle.addMember(circleId, user_id);
    res.json({ message: 'User added to circle' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add member' });
  }
};

// Removes a user from a circle. Only the circle's owner may remove members.
// Returns 403 if the requester is not the owner.
exports.removeMember = async (req, res) => {
  try {
    const { id: circleId, userId } = req.params;

    const isOwner = await Circle.isOwner(circleId, req.user.id);
    if (!isOwner) return res.status(403).json({ error: 'Unauthorized' });

    await Circle.removeMember(circleId, userId);
    res.json({ message: 'User removed from circle' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to remove member' });
  }
};

// Deletes a circle by ID. The delete only succeeds if the requester is the owner
// (enforced at the model level via an owner_id check). Returns 404 if not found or unauthorized.
exports.deleteCircle = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Circle.delete(id, req.user.id);

    if (!deleted) return res.status(404).json({ error: 'Circle not found or unauthorized' });
    res.json({ message: 'Circle deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete circle' });
  }
};

// Checks whether the authenticated user and the target user share at least one circle.
// Used by ProfilePage to decide whether to show circle-restricted content on a profile.
exports.getSharedStatus = async (req, res) => {
  try {
    const { username } = req.params;
    const inCircle = await Circle.checkSharedCircle(req.user.id, username);
    res.json({ inCircle });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Circle check failed' });
  }
};

// Returns all circles owned by the authenticated user (name + id only).
// Used when selecting visibility for a new post or moving an existing post to a circle.
exports.getMyCircles = async (req, res) => {
  try {
    const circles = await Circle.getByOwner(req.user.id);
    res.json(circles);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch your circles' });
  }
};

// Returns all circles owned by the authenticated user with their full member list.
// Members include id, username, avatar_url, first_name, and last_name.
// Used by the Socials page to manage circle memberships.
exports.getCirclesWithMembers = async (req, res) => {
  try {
    const circles = await Circle.getWithMembers(req.user.id);
    res.json(circles);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch circles with members' });
  }
};
