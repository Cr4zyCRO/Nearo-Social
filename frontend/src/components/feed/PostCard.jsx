// src/components/feed/PostCard.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const renderContent = (text, navigate) => {
  const parts = text.split(/(#\w+)/g);
  return parts.map((part, i) =>
    part.startsWith('#') ? (
      <span
        key={i}
        className="post-hashtag"
        onClick={(e) => { e.stopPropagation(); navigate(`/hashtag/${part.slice(1)}`); }}
      >
        {part}
      </span>
    ) : part
  );
};
import { Heart, MessageCircle, MoreHorizontal, User, Lock } from 'lucide-react';
import MediaCarousel from '../post/MediaCarousel';
import PostActionsMenu from '../post/PostActionsMenu';
import authStore from '../../stores/authStore';
import { API_BASE_URL } from '../../utils/constants';

const PostCard = ({ post, onLikeToggle, onOpenDetail, onPostDelete, onPostUpdate }) => {
  const navigate = useNavigate();
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likeCount, setLikeCount] = useState(post.like_count ?? 0);
  const [isLiking, setIsLiking] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const isOwnPost = authStore.user?.id === post.user_id;

  const handleLike = async (e) => {
    e.stopPropagation();
    if (isLiking) return;
    setIsLiking(true);
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount(c => wasLiked ? c - 1 : c + 1);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/posts/${post.id}/like`, {
        method: wasLiked ? 'DELETE' : 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      onLikeToggle?.(post.id, !wasLiked);
    } catch {
      setLiked(wasLiked);
      setLikeCount(c => wasLiked ? c + 1 : c - 1);
    } finally {
      setIsLiking(false);
    }
  };

  const handleProfileClick = (e) => {
    e.stopPropagation();
    navigate(`/${post.username}`);
  };

  const handleCardClick = () => onOpenDetail?.(post);
  const handleCommentClick = (e) => { e.stopPropagation(); onOpenDetail?.(post, true); };

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m`;
    if (hours < 24) return `${hours}h`;
    if (days < 7) return `${days}d`;
    return new Date(dateStr).toLocaleDateString();
  };

  return (
    <article className={`post-card${showMenu ? ' post-card--menu-open' : ''}`} onClick={handleCardClick}>
      {/* Header */}
      <div className="post-card-header">
        <button className="post-card-avatar-btn" onClick={handleProfileClick}>
          {post.avatar_url ? (
            <img src={post.avatar_url} alt={post.username} className="post-card-avatar" />
          ) : (
            <div className="post-card-avatar-placeholder"><User size={20} /></div>
          )}
        </button>

        <div className="post-card-meta">
          <div className="post-card-meta-top">
            <button className="post-card-username-btn" onClick={handleProfileClick}>
              @{post.username}
            </button>
            {post.visibility === 'circles' && post.circles && post.circles.length > 0 && (
              <div className="post-circle-badges" onClick={e => e.stopPropagation()}>
                {post.circles.map(c => (
                  <span key={c.id} className="post-circle-badge">
                    <Lock size={10} />
                    {c.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          <span className="post-card-time">{timeAgo(post.created_at)}</span>
        </div>

        {/* 3-dot menu for own posts */}
        {isOwnPost && (
          <div className="post-card-menu-wrap" onClick={e => e.stopPropagation()}>
            <button
              className="post-card-menu-btn"
              onClick={() => setShowMenu(v => !v)}
            >
              <MoreHorizontal size={18} />
            </button>
            {showMenu && (
              <PostActionsMenu
                post={post}
                onEdit={(p) => onPostUpdate?.(p, 'edit')}
                onDelete={(id) => onPostDelete?.(id)}
                onMoveToCircle={(p) => onPostUpdate?.(p, 'circle')}
                onClose={() => setShowMenu(false)}
              />
            )}
          </div>
        )}
      </div>

      {/* Text content */}
      {post.content && <p className="post-card-content">{renderContent(post.content, navigate)}</p>}

      {/* Media */}
      {post.media && post.media.length > 0 && (
        <MediaCarousel
          media={post.media}
          onMediaClick={() => onOpenDetail?.(post)}
        />
      )}

      {/* Actions — no Share */}
      <div className="post-card-actions">
        <button
          className={`post-card-action ${liked ? 'liked' : ''}`}
          onClick={handleLike}
          disabled={isLiking}
        >
          <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
          {likeCount > 0 && <span>{likeCount}</span>}
        </button>

        <button className="post-card-action" onClick={handleCommentClick}>
          <MessageCircle size={18} />
          {post.comment_count > 0 && <span>{post.comment_count}</span>}
        </button>
      </div>
    </article>
  );
};

export default PostCard;
