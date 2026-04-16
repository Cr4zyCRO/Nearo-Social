const Notification = require('../models/Notifications');

// Persists a notification to the database and, if the recipient is currently online,
// emits it in real-time via Socket.io.
//
// Parameters:
//   io           — the Socket.io server instance (attached to req.io by server.js)
//   onlineUsers  — Map<userId, socketId> of currently connected users
//   recipientId  — the user who should receive the notification
//   senderId     — the user who triggered the event (used to skip self-notifications in the model)
//   type         — notification type string (e.g. 'LIKE_POST', 'FOLLOW_REQUEST')
//   postId       — optional related post ID
//   commentId    — optional related comment ID
//   payload      — extra data emitted over the socket (message text, sender info, etc.)
const notifyUser = async (
  io,
  onlineUsers,
  {
    recipientId,
    senderId,
    type,
    postId = null,
    commentId = null,
    payload = {},
  },
) => {
  await Notification.create(recipientId, senderId, type, postId, commentId);

  const socketId = onlineUsers.get(recipientId);
  console.log('📨 Notifying:', recipientId, '→ socketId:', socketId);
  console.log('🗺️ All online users:', [...onlineUsers.entries()]);
  if (socketId) {
    io.to(socketId).emit('notification', {
      type,
      postId,
      commentId,
      ...payload,
    });
    console.log('✅ Emitted to socket:', socketId);
  } else {
    console.log('❌ Recipient not online, skipped socket emit');
  }
};

module.exports = notifyUser;
