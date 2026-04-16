// src/components/post/PostDetailOverlay.jsx
import { useState, useEffect, useRef } from 'react';
import { X, Heart, MessageCircle, User, MoreHorizontal } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import MediaCarousel from './MediaCarousel';
import CommentSection from './CommentSection';
import PostActionsMenu from './PostActionsMenu';
import authStore from '../../stores/authStore';
import { API_BASE_URL } from '../../utils/constants';

const PostDetailOverlay = ({ post: initialPost, onClose, focusComments = false, initialMode = null, onPostUpdate, onPostDelete }) => {
  const navigate = useNavigate();
  const [post, setPost] = useState(initialPost);
  const [liked, setLiked] = useState(initialPost.liked_by_me);
  const [likeCount, setLikeCount] = useState(initialPost.like_count ?? 0);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [showMobileComments, setShowMobileComments] = useState(false);

  // Edit state
  const [isEditing, setIsEditing] = useState(initialMode === 'edit');
  const [editContent, setEditContent] = useState(initialPost.content || '');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Circle picker state
  const [showCirclePicker, setShowCirclePicker] = useState(false);
  // Auto-open circle picker if launched in circle mode
  useEffect(() => {
    if (initialMode === 'circle') {
      handleCirclePickerOpen();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [circles, setCircles] = useState([]);
  const [selectedCircleIds, setSelectedCircleIds] = useState([]);
  const [isLoadingCircles, setIsLoadingCircles] = useState(false);
  const [isSavingCircles, setIsSavingCircles] = useState(false);

  const overlayRef = useRef(null);
  const isOwnPost = authStore.user?.id === post.user_id;

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    if (focusComments && window.innerWidth < 768) {
      setShowMobileComments(true);
    }
  }, [focusComments]);

  const handleBackdropClick = (e) => {
    if (e.target === overlayRef.current) onClose();
  };

  const handleLike = async () => {
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount(c => wasLiked ? c - 1 : c + 1);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/posts/${post.id}/like`, {
        method: wasLiked ? 'DELETE' : 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      setLiked(wasLiked);
      setLikeCount(c => wasLiked ? c + 1 : c - 1);
    }
  };

  const handleProfileClick = () => {
    navigate(`/${post.username}`);
    onClose();
  };

  // ── Edit handlers ────────────────────────────────────────
  const handleEditOpen = () => {
    setEditContent(post.content || '');
    setIsEditing(true);
  };

  const handleEditSave = async () => {
    if (isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/posts/${post.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content: editContent }),
      });
      if (!res.ok) throw new Error('Failed to save');
      const updated = await res.json();
      const merged = { ...post, content: updated.content ?? editContent };
      setPost(merged);
      onPostUpdate?.(merged);
      setIsEditing(false);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // ── Circle picker handlers ───────────────────────────────
  const handleCirclePickerOpen = async () => {
    setShowCirclePicker(true);
    setIsLoadingCircles(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/circles/posts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setCircles(data);
      // Pre-select circles the post is already in (if available)
      if (post.circle_ids) {
        setSelectedCircleIds(post.circle_ids);
      } else {
        setSelectedCircleIds([]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingCircles(false);
    }
  };

  const toggleCircle = (id) => {
    setSelectedCircleIds(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const handleCircleSave = async () => {
    if (isSavingCircles) return;
    setIsSavingCircles(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/posts/${post.id}/circles`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ circleIds: selectedCircleIds }),
      });
      if (!res.ok) throw new Error('Failed to save circles');
      const updated = await res.json();
      const merged = { ...post, visibility: updated.visibility ?? (selectedCircleIds.length > 0 ? 'circles' : 'regular') };
      setPost(merged);
      onPostUpdate?.(merged);
      setShowCirclePicker(false);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingCircles(false);
    }
  };

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins  < 1)  return 'just now';
    if (mins  < 60) return `${mins}m`;
    if (hours < 24) return `${hours}h`;
    if (days  < 7)  return `${days}d`;
    return new Date(dateStr).toLocaleDateString();
  };

  const hasMedia = post.media && post.media.length > 0;

  return (
    <div className="post-detail-overlay" ref={overlayRef} onClick={handleBackdropClick}>
      <div className={`post-detail-container ${!hasMedia ? 'no-media' : ''}`}>

        <button className="post-detail-close" onClick={onClose}>
          <X size={24} />
        </button>

        <div className="post-detail-content">
          {hasMedia && (
            <div className="post-detail-media">
              <MediaCarousel media={post.media} variant="detail" />
            </div>
          )}

          <div className="post-detail-sidebar">
            <div className="post-detail-header">
              <button className="post-detail-author" onClick={handleProfileClick}>
                <div className="post-detail-avatar">
                  {post.avatar_url ? (
                    <img src={post.avatar_url} alt={post.username} />
                  ) : (
                    <div className="post-detail-avatar-placeholder">
                      <User size={20} />
                    </div>
                  )}
                </div>
                <div>
                  <p className="post-detail-name">@{post.username}</p>
                  <p className="post-detail-time">{timeAgo(post.created_at)}</p>
                </div>
              </button>

              {isOwnPost && (
                <div className="post-detail-menu-wrap">
                  <button
                    className="post-detail-menu-btn"
                    onClick={() => setShowActionsMenu(!showActionsMenu)}
                  >
                    <MoreHorizontal size={20} />
                  </button>
                  {showActionsMenu && (
                    <PostActionsMenu
                      post={post}
                      onEdit={() => { handleEditOpen(); }}
                      onDelete={onPostDelete}
                      onMoveToCircle={() => { handleCirclePickerOpen(); }}
                      onClose={() => setShowActionsMenu(false)}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Post content / edit */}
            <div className="post-detail-text">
              {isEditing ? (
                <div className="post-edit-form">
                  <textarea
                    className="post-edit-textarea"
                    value={editContent}
                    onChange={e => setEditContent(e.target.value)}
                    rows={4}
                    autoFocus
                  />
                  <div className="post-edit-actions">
                    <button
                      className="post-edit-btn post-edit-btn--cancel"
                      onClick={() => setIsEditing(false)}
                      disabled={isSavingEdit}
                    >
                      Cancel
                    </button>
                    <button
                      className="post-edit-btn post-edit-btn--save"
                      onClick={handleEditSave}
                      disabled={isSavingEdit || !editContent.trim()}
                    >
                      {isSavingEdit ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </div>
              ) : (
                post.content && <p>{post.content}</p>
              )}
            </div>

            {/* Like/Comment actions */}
            <div className="post-detail-actions">
              <button
                className={`post-detail-action ${liked ? 'liked' : ''}`}
                onClick={handleLike}
              >
                <Heart size={22} fill={liked ? 'currentColor' : 'none'} />
                {likeCount > 0 && <span>{likeCount.toLocaleString()}</span>}
              </button>
              <button className="post-detail-action">
                <MessageCircle size={22} />
                {post.comment_count > 0 && <span>{post.comment_count}</span>}
              </button>
            </div>

            {/* Comments section (desktop) */}
            <div className="post-detail-comments-desktop">
              <CommentSection
                postId={post.id}
                postOwnerId={post.user_id}
              />
            </div>
          </div>
        </div>

        {/* Mobile: Bottom sheet for comments */}
        {showMobileComments && (
          <div className="post-detail-mobile-sheet">
            <div className="mobile-sheet-header">
              <h3>Comments</h3>
              <button onClick={() => setShowMobileComments(false)}>
                <X size={20} />
              </button>
            </div>
            <CommentSection
              postId={post.id}
              postOwnerId={post.user_id}
            />
          </div>
        )}

        <button
          className="post-detail-mobile-comment-btn"
          onClick={() => setShowMobileComments(true)}
        >
          <MessageCircle size={20} />
          <span>Comments</span>
        </button>
      </div>

      {/* Circle Picker Modal */}
      {showCirclePicker && (
        <div className="post-circle-picker-backdrop" onClick={e => e.stopPropagation()}>
          <div className="post-circle-picker">
            <div className="post-circle-picker-header">
              <h3>Move to circle</h3>
              <button className="post-circle-picker-close" onClick={() => setShowCirclePicker(false)}>
                <X size={20} />
              </button>
            </div>
            <p className="post-circle-picker-hint">
              Select circles to restrict visibility, or deselect all to make regular.
            </p>
            {isLoadingCircles ? (
              <div className="post-circle-picker-loading">Loading circles…</div>
            ) : circles.length === 0 ? (
              <div className="post-circle-picker-empty">You have no circles yet.</div>
            ) : (
              <ul className="post-circle-picker-list">
                {circles.map(circle => (
                  <li key={circle.id}>
                    <label className="post-circle-picker-item">
                      <input
                        type="checkbox"
                        checked={selectedCircleIds.includes(circle.id)}
                        onChange={() => toggleCircle(circle.id)}
                      />
                      <span>{circle.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <div className="post-circle-picker-footer">
              <button
                className="post-circle-btn post-circle-btn--cancel"
                onClick={() => setShowCirclePicker(false)}
                disabled={isSavingCircles}
              >
                Cancel
              </button>
              <button
                className="post-circle-btn post-circle-btn--save"
                onClick={handleCircleSave}
                disabled={isSavingCircles || isLoadingCircles}
              >
                {isSavingCircles ? 'Saving…' : selectedCircleIds.length > 0 ? 'Move to circle' : 'Make regular'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PostDetailOverlay;
