const Interactions = require('../models/Interactions');
const Interaction = require('../models/Interactions');
const Post = require('../models/Post');
const notifyUser = require('../utils/notifyUser');

// Toggles a like on a post for the authenticated user.
// Calls the model's toggleLike which either inserts or removes a like row
// and updates the post's denormalized like_count. If the post was just liked
// (not unliked) and belongs to someone else, a LIKE_POST notification is sent
// to the post owner via Socket.io.
exports.likePost = async (req, res) => {
  try {
    const { id: postId } = req.params;
    const userId = req.user.id;

    const isLiked = await Interaction.toggleLike(userId, postId);

    if (isLiked) {
      const post = await Post.findById(postId);
      if (post && post.user_id !== userId) {
        await notifyUser(req.io, req.onlineUsers, {
          recipientId: post.user_id,
          senderId: userId,
          type: 'LIKE_POST',
          postId: post.id,
          payload: {
            message: `@${req.user.username} liked your post`,
            user: { username: req.user.username, avatar: req.user.avatar_url },
          },
        });
      }
    }

    res.json({ success: true, isLiked });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error liking post' });
  }
};

// Creates a new comment (or reply) on a post.
// Accepts optional parent_id in the body to make it a threaded reply.
// Updates the post's denormalized comment_count in the same transaction.
// Sends a COMMENT_ON_POST notification to the post owner if they are not the commenter.
exports.commentPost = async (req, res) => {
  try {
    const { id: postId } = req.params;
    const { content, parent_id } = req.body;
    const userId = req.user.id;

    if (!content) return res.status(400).json({ error: 'Comment empty' });

    const comment = await Interaction.createComment(userId, postId, content, parent_id || null);

    const post = await Post.findById(postId);

    if (parent_id) {
      // Reply — notify the parent comment author (if not the same user)
      const parentComment = await Interaction.getCommentById(parent_id);
      if (parentComment && parentComment.user_id !== userId) {
        await notifyUser(req.io, req.onlineUsers, {
          recipientId: parentComment.user_id,
          senderId: userId,
          type: 'REPLY_TO_COMMENT',
          postId: postId,
          commentId: comment.id,
          payload: {
            message: `@${req.user.username} replied to your comment`,
            user: { username: req.user.username, avatar: req.user.avatar_url },
          },
        });
      }
    } else if (post && post.user_id !== userId) {
      // Top-level comment — notify the post owner
      await notifyUser(req.io, req.onlineUsers, {
        recipientId: post.user_id,
        senderId: userId,
        type: 'COMMENT_ON_POST',
        postId: post.id,
        commentId: comment.id,
        payload: {
          message: `@${req.user.username} commented on your post`,
          user: { username: req.user.username, avatar: req.user.avatar_url },
        },
      });
    }

    res.status(201).json(comment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error commenting' });
  }
};

// Fetches all comments for a given post, ordered chronologically.
// Includes parent username for threaded replies and whether the viewer liked each comment.
exports.getComments = async (req, res) => {
  try {
    const comments = await Interaction.getComments(req.params.id, req.user.id);
    res.json(comments);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching comments' });
  }
};

// Deletes a comment by ID. Only the comment author or the post owner may delete it.
// Also cascades to delete any replies to that comment and decrements the post's comment_count.
exports.deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const userId = req.user.id;
    const deleted = await Interaction.deleteComment(commentId, userId);
    if (!deleted) return res.status(403).json({ error: 'Not authorised' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error deleting comment' });
  }
};

// Toggles a like on a specific comment for the authenticated user.
// Returns isLiked: true if the comment is now liked, false if the like was removed.
// Sends a LIKE_COMMENT notification to the comment author when liked (not on unlike).
exports.likeComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const userId = req.user.id;
    const isLiked = await Interaction.toggleCommentLike(userId, commentId);

    if (isLiked) {
      const comment = await Interaction.getCommentById(commentId);
      if (comment && comment.user_id !== userId) {
        await notifyUser(req.io, req.onlineUsers, {
          recipientId: comment.user_id,
          senderId: userId,
          type: 'LIKE_COMMENT',
          postId: comment.post_id,
          commentId: comment.id,
          payload: {
            message: `@${req.user.username} liked your comment`,
            user: { username: req.user.username, avatar: req.user.avatar_url },
          },
        });
      }
    }

    res.json({ success: true, isLiked });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error liking comment' });
  }
};

// Returns all hashtags associated with a specific post.
exports.getPostHashtags = async (req, res) => {
  try {
    const { postId } = req.params;
    const tags = await Interaction.getPostHashtags(postId);
    res.json(tags);
  } catch (err) {
    console.error('Error fetching post hashtags:', err);
    res.status(500).json({ error: 'Failed to fetch hashtags' });
  }
};

// Returns the top N hashtags ordered by usage count (defaults to 10).
// The limit can be customised via the ?limit= query parameter.
exports.getTrendingHashtags = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const trending = await Interaction.getTrendingHashtags(limit);
    res.json(trending);
  } catch (err) {
    console.error('Error fetching trending hashtags:', err);
    res.status(500).json({ error: 'Failed to fetch trending tags' });
  }
};

// Parses hashtags from post content and persists them to the database.
// Called internally after a post is created; not exposed as an HTTP endpoint.
// Extracts all #word patterns from content and delegates to the model to
// upsert each tag and link it to the post via post_hashtags.
exports.handleHashtagsInContent = async (postId, content) => {
  if (!content) return;

  // Regex to find words starting with #
  const hashtagRegex = /#(\w+)/g;
  const matches = content.match(hashtagRegex);

  if (matches) {
    // processHashtags handles the DB logic we wrote in the Model
    await Interaction.processHashtags(postId, matches);
  }
};

// Searches hashtags by prefix for the autocomplete dropdown in the create post UI.
// Accepts ?q= query parameter and returns up to 6 matching tags with their usage counts.
exports.searchHashtags = async (req, res) => {
  try {
    const { q } = req.query; // Matches ?q= in your frontend fetch
    if (!q) return res.json([]);

    const results = await Interaction.searchHashtags(q);
    res.json(results);
  } catch (err) {
    console.error('Hashtag search error:', err);
    res.status(500).json({ error: 'Search failed' });
  }
};

// Accepts a pending follow request from another user.
// Updates the follows row status to 'accepted', increments follower/following counts
// for both parties, mutates the original FOLLOW_REQUEST notification to
// FOLLOW_REQUEST_ACCEPTED (so it persists the resolved state on page refresh),
// and sends a FOLLOW_ACCEPTED notification to the requester.
exports.acceptFollow = async (req, res) => {
  try {
    const myUserId = req.user.id;
    const requesterId = req.params.id;

    const result = await Interactions.acceptRequest(myUserId, requesterId);

    await notifyUser(req.io, req.onlineUsers, {
      recipientId: requesterId,
      senderId: myUserId,
      type: 'FOLLOW_ACCEPTED',
      payload: {
        message: `@${req.user.username} accepted your follow request`,
        user: { username: req.user.username, avatar: req.user.avatar_url },
      },
    });

    res.status(200).json({ success: true, message: 'Follow request accepted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Declines a pending follow request from another user.
// Deletes the pending follows row and mutates the FOLLOW_REQUEST notification
// to FOLLOW_REQUEST_DECLINED so the UI correctly shows the resolved state after refresh.
exports.declineFollowRequest = async (req, res) => {
  try {
    const myUserId = req.user.id;
    const requesterId = req.params.id;

    const result = await Interaction.declineRequest(myUserId, requesterId);

    return res.status(200).json(result);
  } catch (error) {
    console.error('Error declining follow request:', error);
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
};
