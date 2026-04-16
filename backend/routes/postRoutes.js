// Post routes — all mounted under /api/posts and protected by the auth middleware.
// GET    /feed                          — home feed for the authenticated user
// GET    /:username                     — public posts for a user's profile
// GET    /liked/:username               — posts liked by a user
// POST   /                             — create a new post (supports up to 4 file uploads)
// DELETE /:id                          — delete a post
// PATCH  /:id                          — edit post text content
// PATCH  /:id/circles                  — update circle assignments for a post
// GET    /hashtags/search              — autocomplete hashtag search (?q=)
// GET    /hashtags/trending            — top trending hashtags
// GET    /hashtags/:tag/posts          — posts tagged with a specific hashtag
// GET    /:postId/hashtags             — hashtags attached to a specific post
// GET    /:id/comments                 — fetch all comments for a post
// POST   /:id/like                     — toggle like on a post
// POST   /:id/comment                  — add a comment to a post
// DELETE /:id/like                     — remove like from a post
// DELETE /comment/:commentId           — delete a comment
// POST   /comment/:commentId/like      — toggle like on a comment
// DELETE /comment/:commentId/like      — remove like from a comment
const express = require('express');
const router = express.Router();
const postController = require('../controllers/postController');
const interactionController = require('../controllers/interactionController');
const circlesController = require('../controllers/circlesController');
const upload = require('../utils/uploadConfig');
const { protect } = require('../middleware/authMiddleware');


router.use(protect);

/* Posts Routes */
router.get('/feed', protect, postController.getFeed);
router.get('/:username', postController.getUserPosts);
router.get('/liked/:username', postController.getLikedPosts);

router.post('/', upload.array('files', 4), postController.createPost);

router.delete('/:id', postController.deletePost);
router.patch('/:id', postController.updatePost);
router.patch('/:id/circles', postController.setPostCircles);

/* Hashtag Routes */
router.get('/hashtags/search', interactionController.searchHashtags);
router.get('/hashtags/trending', interactionController.getTrendingHashtags);
router.get('/hashtags/:tag/posts', postController.getPostsByHashtag);
router.get('/:postId/hashtags', interactionController.getPostHashtags);
router.get('/:id/comments', interactionController.getComments);

router.post('/:id/like', interactionController.likePost);
router.post('/:id/comment', interactionController.commentPost);

router.delete('/:id/like', interactionController.likePost);
router.delete('/comment/:commentId', interactionController.deleteComment);
router.post('/comment/:commentId/like', interactionController.likeComment);
router.delete('/comment/:commentId/like', interactionController.likeComment);

module.exports = router;
