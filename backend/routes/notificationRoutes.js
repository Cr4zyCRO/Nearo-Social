// Notification routes — all mounted under /api/notifications and protected by the auth middleware.
// GET   /                — fetch the 50 most recent notifications for the current user
// GET   /unread-count    — fetch the count of unseen notifications (polled by the sidebar badge)
// PATCH /mark-all-seen   — mark all notifications as seen
// PATCH /:id/seen        — mark a single notification as seen
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const NotificationsController = require('../controllers/notificationsController');

router.use(protect);

router.get('/', NotificationsController.getNotifications);
router.get('/unread-count', NotificationsController.getUnreadCount);
router.patch('/mark-all-seen', NotificationsController.markAllAsSeen);
router.patch('/:id/seen', NotificationsController.markAsSeen);

module.exports = router;
