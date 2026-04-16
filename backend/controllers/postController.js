const Post = require('../models/Post');
const User = require('../models/User');
const Interactions = require('../models/Interactions');
const interactionController = require('./interactionController');
const { v4: uuidv4 } = require('uuid');
const database = require('../config/database');

// Creates a new post for the authenticated user.
// Handles text content, optional media files (up to 4, stored via multer),
// visibility ('regular' or 'circles'), and circle assignments.
// After saving, processes any hashtags found in the content and sends
// a NEW_POST_FROM_FOLLOWED notification to all accepted followers.
exports.createPost = async (req, res) => {
  try {
    const { content, visibility, circleIds } = req.body;
    const files = req.files || [];

    if ((!content || content.trim() === '') && files.length === 0) {
      return res.status(400).json({ error: `Post can't be empty` });
    }

    const newPostId = uuidv4();

    // 1. Create the post in the DB
    const post = await Post.create(
      {
        id: newPostId,
        user_id: req.user.id,
        content: content,
        visibility: visibility,
        circleIds:
          typeof circleIds === 'string' ? JSON.parse(circleIds) : circleIds,
      },
      files,
    );

    // 2. PROCESS HASHTAGS (Create or Update)
    // This runs in the background; we don't need to await it to send the response
    // unless you want strict consistency.
    if (content) {
      await interactionController.handleHashtagsInContent(post.id, content);
    }

    // 3. Handle Notifications (unchanged)
    const [followers] = await database.execute(
      'SELECT follower_id FROM follows WHERE following_id = ? AND status = "accepted"',
      [req.user.id],
    );

    const notificationPromises = followers.map(async (f) => {
      await Interactions.createNotification(
        f.follower_id,
        req.user.id,
        'NEW_POST_FROM_FOLLOWED',
        post.id,
      );

      const socketId = req.onlineUsers.get(f.follower_id);
      if (socketId) {
        req.io.to(socketId).emit('notification', {
          type: 'new_post',
          message: `@${req.user.username} posted something new!`,
          postId: post.id,
          user: req.user,
        });
      }
    });

    await Promise.all(notificationPromises);

    res.status(201).json({ message: 'Post created', post });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error creating post' });
  }
};

// Deletes a post by ID. Only the post owner or an admin may delete it.
// Returns 404 if the post doesn't exist, 403 if the requester is not authorized.
exports.deletePost = async (req, res) => {
  try {
    const postId = req.params.id;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await Post.delete(postId);
    res.json({ message: 'Post deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error deleting post' });
  }
};

// Updates the text content of a post. Only the post owner may edit it.
// Returns the full updated post object on success.
exports.updatePost = async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    const post = await Post.findById(id);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.user_id !== req.user.id) return res.status(403).json({ error: 'Not authorized' });
    await Post.update(id, { content });
    const updated = await Post.findById(id);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error updating post' });
  }
};

// Returns the home feed for the authenticated user: their own posts plus posts
// from users they follow (accepted follows only). Circle posts are included only
// if the viewer is a member of the relevant circle. Returns up to 50 posts
// ordered by newest first, with media and circle badge data attached.
exports.getFeed = async (req, res) => {
  try {
    const posts = await Post.getFeed(req.user.id);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching feed' });
  }
};

// Returns all public posts tagged with a given hashtag, ordered by newest first.
// Respects privacy: hides posts from private accounts the viewer doesn't follow,
// and excludes circle-only posts entirely.
exports.getPostsByHashtag = async (req, res) => {
  try {
    const { tag } = req.params;
    if (!tag) return res.status(400).json({ error: 'Tag required' });
    const posts = await Post.getByHashtag(tag, req.user.id);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching hashtag posts' });
  }
};

// Returns public (non-circle) posts for a given username.
// Used by the profile page Posts and Media tabs. Media-only filtering
// can be applied at the model level via the optional onlyMedia flag.
exports.getUserPosts = async (req, res) => {
  try {
    const targetUserId = await User.findIdByUsername(req.params.username);
    if (!targetUserId) return res.status(404).json({ error: 'User not found' });

    // The frontend filters media locally, but you can also pass a query param ?media=true
    const posts = await Post.getPostsByUsername(targetUserId, req.user.id);
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching posts' });
  }
};

// Returns all posts that the target user has liked, ordered by when they were liked.
// Used by the profile page Liked tab.
exports.getLikedPosts = async (req, res) => {
  try {
    const targetUserId = await User.findIdByUsername(req.params.username);
    const posts = await Post.getLikedPostsByUsername(targetUserId, req.user.id);
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching liked posts' });
  }
};

// Returns circle-visibility posts for a given user's profile.
// If the viewer is the owner, all circle posts are returned. Otherwise only
// posts from circles the viewer is a member of are included.
exports.getCirclePosts = async (req, res) => {
  try {
    const targetUserId = await User.findIdByUsername(req.params.username);
    const posts = await Post.getCirclePostsByUsername(
      targetUserId,
      req.user.id,
    );
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching circle posts' });
  }
};

// Replaces the circle assignments for an existing post.
// If circleIds is non-empty, sets visibility to 'circles'; if empty, reverts to 'regular'.
// Used when the owner moves a post into or out of a circle from the 3-dot menu.
exports.setPostCircles = async (req, res) => {
  try {
    const { id } = req.params;
    const { circleIds } = req.body;
    const post = await Post.findById(id);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.user_id !== req.user.id) return res.status(403).json({ error: 'Not authorized' });
    await Post.setCircles(id, circleIds || []);
    const updated = await Post.findById(id);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error updating post circles' });
  }
};
