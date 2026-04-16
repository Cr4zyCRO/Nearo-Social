const User = require('../models/User');
const Follow = require('../models/Follow');
const Interactions = require('../models/Interactions');
const notifyUser = require('../utils/notifyUser');

// Returns a user's public profile by username, including follower/following/post counts.
// Returns 404 if no user with that username exists.
exports.getProfile = async (req, res) => {
  try {
    const user = await User.getPersonalProfile(req.params.username);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getUserPosts = async (req, res) => {
  try {
    const targetUserId = await User.findIdByUsername(req.params.username);
    if (!targetUserId) return res.status(404).json({ error: 'User not found' });

    const posts = await User.getPosts(targetUserId, req.user.id);
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching user posts' });
  }
};

// Searches for users by username, first name, or last name prefix.
// Accepts ?q= query parameter. Returns up to 10 results excluding the requester.
exports.searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.trim() === '') return res.json([]);

    const users = await User.search(q, req.user.id);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Search error' });
  }
};

// Sends a follow request or immediately follows a user depending on their privacy setting.
// Public accounts: follow is accepted instantly and a NEW_FOLLOWER notification is sent.
// Private accounts: creates a pending request and sends a FOLLOW_REQUEST notification.
// Returns 400 if the user tries to follow themselves or if a follow/request already exists.
exports.followUser = async (req, res) => {
  try {
    const targetId = req.params.id;
    const followerId = req.user.id;

    if (targetId === followerId)
      return res.status(400).json({ error: 'You cannot follow yourself' });

    const status = await User.follow(followerId, targetId);

    if (status === 'accepted') {
      await notifyUser(req.io, req.onlineUsers, {
        recipientId: targetId,
        senderId: followerId,
        type: 'NEW_FOLLOWER',
        payload: {
          message: `@${req.user.username} started following you`,
          user: { username: req.user.username, avatar: req.user.avatar_url },
        },
      });
    } else if (status === 'pending') {
      await notifyUser(req.io, req.onlineUsers, {
        recipientId: targetId,
        senderId: followerId,
        type: 'FOLLOW_REQUEST',
        payload: {
          message: `@${req.user.username} requested to follow you`,
          user: { username: req.user.username, avatar: req.user.avatar_url },
        },
      });
    }

    res.json({ message: `Follow status: ${status}` });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(400).json({ error: 'Already following or requested' });
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// Removes the follow relationship (or cancels a pending request) from the authenticated
// user to the target user. Decrements follower/following counts if the follow was accepted.
exports.unfollowUser = async (req, res) => {
  try {
    const targetId = req.params.id;
    const followerId = req.user.id;

    await User.unfollow(followerId, targetId);
    res.json({ message: 'Unfollowed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// Returns up to 20 randomly ordered user suggestions for the authenticated user to follow.
// Excludes the requester and anyone they already follow or have a pending request to.
// Includes a follows_me flag so the frontend can show a "Follow Back" label.
exports.getSuggestions = async (req, res) => {
  try {
    const suggestions = await User.getSuggestions(req.user.id);
    res.json(suggestions);
  } catch (error) {
    console.error('Error fetching suggestions:', error);
    res.status(500).json({ error: 'Server error fetching suggestions' });
  }
};

// Returns a user's posts filtered by profile tab (all, media, circles, liked).
// Visibility rules apply: circle posts are hidden from non-members, private accounts
// are blocked unless the viewer follows them.
exports.getUserPosts = async (req, res) => {
  try {
    const { username } = req.params;
    const { tab } = req.query; // 'all', 'media', 'circles', or 'liked'
    const viewerId = req.user.id;

    const targetUserId = await User.findIdByUsername(username);
    if (!targetUserId) return res.status(404).json({ error: 'User not found' });

    const posts = await User.getPostsByTab(targetUserId, viewerId, tab);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching posts' });
  }
};

// Returns users that the authenticated user follows but who do NOT follow back.
// Used by the Socials page "Following" tab.
exports.getProfilesIFollow = async (req, res) => {
  try {
    const userId = req.user.id;
    const profiles = await Follow.getFollowing(userId);
    res.status(200).json(profiles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch following list' });
  }
};

// Returns users that follow the authenticated user but who the user does NOT follow back.
// Used by the Socials page "Followers" tab.
exports.getProfilesThatFollowMe = async (req, res) => {
  try {
    const userId = req.user.id;
    const profiles = await Follow.getFollowers(userId);
    res.status(200).json(profiles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch followers list' });
  }
};

// Returns mutual friends — users that the authenticated user follows AND who follow back.
// Supports optional ?q= search parameter to filter by name or username.
// Used by the Socials page "Mutuals" tab and circle member selection.
exports.getMutualFriends = async (req, res) => {
  try {
    const userId = req.user.id;
    const search = req.query.q || null;
    const profiles = await Follow.getMutuals(userId, search);
    res.status(200).json(profiles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch mutual friends' });
  }
};

// Returns all pending inbound follow requests for the authenticated user.
// Used by the Socials page "Friend Requests" tab.
exports.getFriendRequests = async (req, res) => {
  try {
    const userId = req.user.id;
    const followRequests = await Follow.getFriendRequests(userId);
    res.status(200).json(followRequests);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: 'Faild to fetch Firend Requests', error });
  }
};

// Updates the authenticated user's profile fields (name, bio, username, privacy).
// Checks that the new username is not already taken by another user before saving.
// Returns the full updated profile on success.
exports.updateProfile = async (req, res) => {
  try {
    const { first_name, last_name, bio, username, is_private } = req.body;
    const userId = req.user.id;

    if (username && username !== req.user.username) {
      const taken = await User.isUsernameTaken(username, userId);
      if (taken)
        return res.status(400).json({ error: 'Username already taken' });
    }

    await User.updateProfile(userId, { first_name, last_name, bio, username, is_private });

    // Return updated user
    const updated = await User.getPersonalProfile(
      username ?? req.user.username,
    );
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

// Handles avatar image upload for the authenticated user.
// The file is processed by multer (stored under /uploads/<userId>/) before this handler runs.
// Saves the resulting URL to the user's avatar_url column and returns it.
exports.uploadAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const avatarUrl = `/uploads/${req.user.id}/${req.file.filename}`;
    await User.updateAvatar(req.user.id, avatarUrl);
    res.json({ avatar_url: avatarUrl });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to upload avatar' });
  }
};

// Returns the follow relationship in both directions between the authenticated user
// and a target user (by ID): outgoing (me→them) and incoming (them→me).
// Each direction is null | 'pending' | 'accepted'. Used by ProfilePage to render
// the correct follow button state and incoming request UI.
exports.getFollowStatus = async (req, res) => {
  try {
    const both = await User.getFollowStatusBoth(req.user.id, req.params.id);
    res.json({ status: both.outgoing, incoming: both.incoming });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get follow status' });
  }
};
