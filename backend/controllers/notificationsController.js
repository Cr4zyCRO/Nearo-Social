const Notification = require('../models/Notifications');

// Returns the 50 most recent notifications for the authenticated user,
// including sender info and a preview of the related post content.
exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.getAll(req.user.id);
    res.json(notifications);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
};

// Returns the count of unseen notifications for the authenticated user.
// Polled periodically by the frontend to keep the badge in the sidebar up to date.
exports.getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.getUnreadCount(req.user.id);
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch unread count' });
  }
};

// Marks a single notification as seen. Only marks it if it belongs to the
// authenticated user (recipient_id check enforced in the model).
exports.markAsSeen = async (req, res) => {
  try {
    await Notification.markAsSeen(req.params.id, req.user.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark notification as seen' });
  }
};

// Marks all unseen notifications as seen for the authenticated user in a single query.
// Called when the user clicks "Mark all as read" on the notifications page.
exports.markAllAsSeen = async (req, res) => {
  try {
    await Notification.markAllAsSeen(req.user.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark all as seen' });
  }
};
