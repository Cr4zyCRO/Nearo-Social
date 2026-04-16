// Circle routes — all mounted under /api/circles and protected by the auth middleware.
// GET    /circles/with-members             — fetch owner's circles with full member list
// GET    /circles/posts                    — fetch owner's circles (for post visibility picker)
// GET    /circles/posts/:username          — fetch circle posts for a user's profile tab
// POST   /circles                          — create a new circle
// DELETE /circles/:id                      — delete a circle
// POST   /circles/:id/members             — add a member to a circle
// DELETE /circles/:id/members/:userId      — remove a member from a circle
const express = require('express');
const router = express.Router();
const postController = require('../controllers/postController');
const circlesController = require('../controllers/circlesController');
const upload = require('../utils/uploadConfig');
const { protect } = require('../middleware/authMiddleware');

/**
 	/circles/with-members           GET	    Fetches user's circles including member details
	/circles	                    POST	Creates a new circle
	/circles/:id	                DELETE	Deletes an entire circle
	/circles/:id/members/:userId	DELETE	Removes a specific member from a circle
	/circles/:id/members	        POST	Adds a member to a circle
	/posts/circles	                GET	    Fetches circles specifically for post visibility selection
	/posts/circles/:username	    GET	    Fetches circle-exclusive posts from a user

 */

/* Circle Routes (/api/circles/)*/
router.use(protect);

router.get('/posts', circlesController.getMyCircles);
router.get('/with-members', circlesController.getCirclesWithMembers);
router.get('/shared/:username', circlesController.getSharedStatus);
router.get('/posts/:username', postController.getCirclePosts);

router.post('/', circlesController.createCircle);

router.delete('/:id', circlesController.deleteCircle);

router.post('/:id/members', circlesController.addMember);
router.delete('/:id/members/:userId', circlesController.removeMember);


module.exports = router;