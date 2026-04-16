import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, MessageCircle, UserPlus, UserCheck, UserX, Bell, User, Check, X } from 'lucide-react';
import notificationStore from '../../stores/notificationStore';
import { API_BASE_URL } from '../../utils/constants';

const NotificationItem = ({ notification }) => {
  const navigate = useNavigate();
  // 'pending' | 'accepted' | 'declined'
  const [requestState, setRequestState] = useState(() => {
    if (notification.type === 'FOLLOW_REQUEST')          return 'pending';
    if (notification.type === 'FOLLOW_REQUEST_ACCEPTED') return 'accepted';
    if (notification.type === 'FOLLOW_REQUEST_DECLINED') return 'declined';
    return null;
  });
  const [actionLoading, setActionLoading] = useState(false);

  const isFollowRequest = notification.type === 'FOLLOW_REQUEST' ||
                          notification.type === 'FOLLOW_REQUEST_ACCEPTED' ||
                          notification.type === 'FOLLOW_REQUEST_DECLINED';

  const getIcon = () => {
    if (isFollowRequest) {
      if (requestState === 'accepted') return <UserCheck size={20} className="notif-icon-accepted" />;
      if (requestState === 'declined') return <UserX size={20} className="notif-icon-declined" />;
      return <UserPlus size={20} className="notif-icon-follow" />;
    }
    switch (notification.type) {
      case 'LIKE_POST':
      case 'LIKE_COMMENT':
        return <Heart size={20} className="notif-icon-heart" />;
      case 'COMMENT_ON_POST':
      case 'REPLY_TO_COMMENT':
        return <MessageCircle size={20} className="notif-icon-comment" />;
      case 'NEW_FOLLOWER':
      case 'FOLLOW_ACCEPTED':
        return <UserCheck size={20} className="notif-icon-accepted" />;
      case 'NEW_POST_FROM_FOLLOWED':
        return <Bell size={20} className="notif-icon-bell" />;
      default:
        return <Bell size={20} />;
    }
  };

  const getMessage = () => {
    const sender = notification.sender_username
      ? `@${notification.sender_username}`
      : 'Someone';

    if (isFollowRequest) {
      if (requestState === 'accepted') return <><strong>{sender}</strong> — you accepted their request</>;
      if (requestState === 'declined') return <><strong>{sender}</strong> — you declined their request</>;
      return <><strong>{sender}</strong> wants to follow you</>;
    }

    switch (notification.type) {
      case 'NEW_FOLLOWER':      return <><strong>{sender}</strong> started following you</>;
      case 'FOLLOW_ACCEPTED':   return <><strong>{sender}</strong> accepted your follow request</>;
      case 'LIKE_POST':         return <><strong>{sender}</strong> liked your post</>;
      case 'LIKE_COMMENT':      return <><strong>{sender}</strong> liked your comment</>;
      case 'COMMENT_ON_POST':   return <><strong>{sender}</strong> commented on your post</>;
      case 'REPLY_TO_COMMENT':  return <><strong>{sender}</strong> replied to your comment</>;
      case 'NEW_POST_FROM_FOLLOWED': return <><strong>{sender}</strong> posted something new</>;
      default: return <>{notification.type}</>;
    }
  };

  const getTimeAgo = () => {
    const diff = Date.now() - new Date(notification.created_at).getTime();
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins  < 1)  return 'just now';
    if (mins  < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days  < 7)  return `${days}d ago`;
    return new Date(notification.created_at).toLocaleDateString();
  };

  const handleAccept = async (e) => {
    e.stopPropagation();
    if (actionLoading) return;
    setActionLoading(true);
    notificationStore.removeNotification(notification.id);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/user/${notification.sender_id}/follow/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (e) { console.error(e); }
  };

  const handleDecline = async (e) => {
    e.stopPropagation();
    if (actionLoading) return;
    setActionLoading(true);
    notificationStore.removeNotification(notification.id);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/user/${notification.sender_id}/follow/decline`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (e) { console.error(e); }
  };

  const handleClick = async () => {
    // Don't navigate if clicking the action buttons (they stopPropagation)
    if (!notification.seen) await notificationStore.markAsSeen(notification.id);
    if (notification.sender_username) navigate(`/${notification.sender_username}`);
  };

  return (
    <div
      className={`notif-item ${notification.seen && requestState !== 'pending' ? '' : 'unseen'}`}
      onClick={handleClick}
    >
      <div className="notif-icon-wrap">{getIcon()}</div>

      <div className="notif-avatar">
        {notification.sender_avatar_url ? (
          <img src={notification.sender_avatar_url} alt={notification.sender_username} />
        ) : (
          <div className="notif-avatar-placeholder"><User size={18} /></div>
        )}
      </div>

      <div className="notif-content">
        <p className="notif-message">{getMessage()}</p>
        {notification.post_content && (
          <p className="notif-preview">"{notification.post_content}"</p>
        )}
        <span className="notif-time">{getTimeAgo()}</span>

        {isFollowRequest && requestState === 'pending' && (
          <div className="notif-follow-actions" onClick={e => e.stopPropagation()}>
            <button
              className="notif-follow-btn notif-follow-btn--accept"
              onClick={handleAccept}
              disabled={actionLoading}
            >
              <Check size={13} />
              Accept
            </button>
            <button
              className="notif-follow-btn notif-follow-btn--decline"
              onClick={handleDecline}
              disabled={actionLoading}
            >
              <X size={13} />
              Decline
            </button>
          </div>
        )}
      </div>

      {!notification.seen && requestState !== 'accepted' && requestState !== 'declined' && (
        <div className="notif-unread-dot" />
      )}
    </div>
  );
};

export default NotificationItem;
