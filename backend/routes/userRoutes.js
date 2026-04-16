const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const interactionController = require('../controllers/interactionController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../utils/uploadConfig');

// User routes — all mounted under /api/user and protected by the auth middleware.
//
// GET    /profile/:username         — fetch a user's public profile
// GET    /suggestions               — fetch recommended users to follow
// GET    /search                    — search users by query (?q=)
// GET    /following                 — one-way following list (I follow, they don't follow back)
// GET    /followers                 — one-way followers list (they follow me, I don't follow back)
// GET    /mutual                    — mutual friends (follow each other)
// GET    /follow-requests           — pending inbound follow requests
// GET    /posts/:username           — posts for a user (tab-filtered)
// POST   /:id/follow                — follow or send a follow request to a user
// POST   /:id/follow/accept         — accept an inbound follow request
// DELETE /:id/unfollow              — unfollow or cancel a pending request
// DELETE /:id/follow/decline        — decline an inbound follow request
// GET    /follow-status/:id         — get follow status in both directions
// PATCH  /profile                   — update the authenticated user's profile
// POST   /avatar                    — upload a new avatar image
/*
/user/profile/:username	GET	Fetches public profile data
/user/:id/follow	POST	Sends follow request / follows a user
/user/:id/unfollow	DELETE	Unfollows a user
/user/:username/follow/accept	POST	Accepts a pending follow request
/user/:username/follow/decline	DELETE	Rejects a pending follow request
/user/suggestions	GET	Fetches recommended users to follow
/user/search?q=	GET	Searches for users by query
/user/following	GET	Fetches list of users being followed
/user/followers	GET	Fetches list of followers
/user/mutual	GET	Fetches mutual friends (friends who follow back)
/user/follow-requests	GET	Fetches pending inbound follow requests
*/

router.use(protect);

//==== GET REQUESTS (/api/user)
router.get('/profile/:username', userController.getProfile);
router.get('/suggestions', userController.getSuggestions);
router.get('/search', userController.searchUsers);
router.get('/following', userController.getProfilesIFollow);
router.get('/followers', userController.getProfilesThatFollowMe);
router.get('/mutual', userController.getMutualFriends);
router.get('/follow-requests', protect, userController.getFriendRequests);

//---- check where it is used
router.get('/posts/:username', protect, userController.getUserPosts);

//==== POST REQUESTS (/api/user)
router.post('/:id/follow', userController.followUser);
router.post('/:id/follow/accept', interactionController.acceptFollow);

//==== DELETE REQUESTS (/api/user)
router.delete('/:id/unfollow', userController.unfollowUser);
router.delete(
  '/:id/follow/decline',
  interactionController.declineFollowRequest,
);

router.get('/follow-status/:id', userController.getFollowStatus);
router.patch('/profile', userController.updateProfile);
router.post('/avatar', upload.single('avatar'), userController.uploadAvatar);

module.exports = router;
