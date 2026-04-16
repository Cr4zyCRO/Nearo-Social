// src/components/post/CommentSection.jsx
import { useState, useEffect, useRef } from 'react';
import { Heart, ChevronDown, ChevronUp, Trash2, User, Send, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import authStore from '../../stores/authStore';
import { API_BASE_URL } from '../../utils/constants';

/* ── Inline delete-confirm modal ─────────────────────────── */
const DeleteConfirm = ({ onConfirm, onCancel }) => (
  <div className="comment-delete-backdrop" onClick={onCancel}>
    <div className="comment-delete-modal" onClick={e => e.stopPropagation()}>
      <AlertTriangle size={22} className="comment-delete-icon" />
      <p className="comment-delete-title">Delete comment?</p>
      <p className="comment-delete-sub">This can't be undone.</p>
      <div className="comment-delete-actions">
        <button className="comment-delete-cancel" onClick={onCancel}>Cancel</button>
        <button className="comment-delete-confirm" onClick={onConfirm}>Delete</button>
      </div>
    </div>
  </div>
);

const CommentSection = ({ postId, postOwnerId }) => {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [comments, setComments]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [newComment, setNewComment]   = useState('');
  const [replyingTo, setReplyingTo]   = useState(null);
  // replyingTo shape: { rootId, targetUsername, targetId }
  // rootId = top-level comment id to attach the reply to
  // targetUsername = who we're addressing in the reply prefix
  const [submitting, setSubmitting]   = useState(false);
  const [openThreads, setOpenThreads] = useState(new Set());
  const [pendingDelete, setPendingDelete] = useState(null);

  const currentUserId = authStore.user?.id;
  const currentUsername = authStore.user?.username;

  useEffect(() => { fetchComments(); }, [postId]);

  const fetchComments = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/posts/${postId}/comments`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setComments(Array.isArray(data) ? data : []);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleSubmitComment = async () => {
    const text = newComment.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');

      // Always attach to the root parent — never nest deeper than 1 level
      const parentId = replyingTo?.rootId ?? null;

      const res = await fetch(`${API_BASE_URL}/posts/${postId}/comment`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text, parent_id: parentId }),
      });
      if (res.ok) {
        const newC = await res.json();
        setComments(prev => [...prev, { ...newC, liked_by_me: false, like_count: 0 }]);
        // Auto-open the thread we just replied to
        if (parentId) setOpenThreads(prev => new Set([...prev, parentId]));
        setNewComment('');
        setReplyingTo(null);
      }
    } catch (e) { console.error(e); }
    finally { setSubmitting(false); }
  };

  const handleDeleteComment = async (commentId) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_BASE_URL}/posts/comment/${commentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setComments(prev => prev.filter(c => c.id !== commentId && c.parent_id !== commentId));
    }
    setPendingDelete(null);
  };

  const handleLikeComment = async (commentId) => {
    const comment = comments.find(c => c.id === commentId);
    if (!comment) return;
    const wasLiked = comment.liked_by_me;
    setComments(prev => prev.map(c =>
      c.id === commentId
        ? { ...c, liked_by_me: !wasLiked, like_count: (c.like_count ?? 0) + (wasLiked ? -1 : 1) }
        : c,
    ));
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/posts/comment/${commentId}/like`, {
        method: wasLiked ? 'DELETE' : 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      setComments(prev => prev.map(c =>
        c.id === commentId ? { ...c, liked_by_me: wasLiked, like_count: comment.like_count } : c,
      ));
    }
  };

  // Start a reply — resolve root parent so nested replies always land in the same thread
  const startReply = (comment) => {
    // If the comment itself is a reply, its rootId = comment.parent_id (already a top-level)
    // If it's a top-level comment, its rootId = comment.id
    const rootId = comment.parent_id ?? comment.id;
    setReplyingTo({
      rootId,
      targetId: comment.id,
      targetUsername: comment.username,
    });
    setNewComment('');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const toggleThread = (parentId) => {
    setOpenThreads(prev => {
      const next = new Set(prev);
      next.has(parentId) ? next.delete(parentId) : next.add(parentId);
      return next;
    });
  };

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

  const topLevel = comments.filter(c => !c.parent_id);
  const getReplies = (parentId) => comments.filter(c => c.parent_id === parentId);

  // Reply label shown in the input bar: "@me > @target" or just "@target"
  const replyLabel = replyingTo
    ? `@${currentUsername} → @${replyingTo.targetUsername}`
    : null;

  return (
    <div className="comment-section">
      {pendingDelete && (
        <DeleteConfirm
          onConfirm={() => handleDeleteComment(pendingDelete)}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {/* Input */}
      <div className="comment-input-wrap">
        <div className="comment-input-avatar">
          {authStore.user?.avatar_url
            ? <img src={authStore.user.avatar_url} alt="" />
            : <div className="comment-input-avatar-placeholder"><User size={16} /></div>}
        </div>
        <div className="comment-input-group">
          {replyingTo && (
            <div className="comment-replying-to">
              <span>{replyLabel}</span>
              <button onClick={() => setReplyingTo(null)}>✕</button>
            </div>
          )}
          <div className="comment-input-row">
            <input
              ref={inputRef}
              type="text"
              placeholder={replyingTo ? `Reply to @${replyingTo.targetUsername}…` : 'Add a comment…'}
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSubmitComment()}
              className="comment-input"
            />
            <button
              className="comment-submit-btn"
              onClick={handleSubmitComment}
              disabled={!newComment.trim() || submitting}
            >
              {submitting ? '…' : <Send size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="comments-list">
        {loading ? (
          <p className="comments-loading">Loading comments...</p>
        ) : topLevel.length === 0 ? (
          <p className="comments-empty">No comments yet. Be the first!</p>
        ) : (
          topLevel.map(comment => {
            const replies = getReplies(comment.id);
            const isOpen = openThreads.has(comment.id);
            return (
              <div key={comment.id} className="comment-thread">
                <CommentItem
                  comment={comment}
                  onLike={handleLikeComment}
                  onReply={startReply}
                  onDelete={() => setPendingDelete(comment.id)}
                  canDelete={comment.user_id === currentUserId || postOwnerId === currentUserId}
                  timeAgo={timeAgo}
                  navigate={navigate}
                />

                {replies.length === 1 && (
                  <div className="comment-replies-inline">
                    <CommentItem
                      comment={replies[0]}
                      onLike={handleLikeComment}
                      onReply={startReply}
                      onDelete={() => setPendingDelete(replies[0].id)}
                      canDelete={replies[0].user_id === currentUserId || postOwnerId === currentUserId}
                      timeAgo={timeAgo}
                      navigate={navigate}
                      isReply
                    />
                  </div>
                )}

                {replies.length > 1 && (
                  <div className="comment-replies-collapsible">
                    <button className="comment-replies-toggle" onClick={() => toggleThread(comment.id)}>
                      {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {isOpen ? 'Hide replies' : `View ${replies.length} replies`}
                    </button>
                    {isOpen && (
                      <div className="comment-replies-list">
                        {replies.map(reply => (
                          <CommentItem
                            key={reply.id}
                            comment={reply}
                            onLike={handleLikeComment}
                            onReply={startReply}
                            onDelete={() => setPendingDelete(reply.id)}
                            canDelete={reply.user_id === currentUserId || postOwnerId === currentUserId}
                            timeAgo={timeAgo}
                            navigate={navigate}
                            isReply
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

const CommentItem = ({ comment, onLike, onReply, onDelete, canDelete, timeAgo, navigate, isReply = false }) => (
  <div className={`comment-item${isReply ? ' comment-item--reply' : ''}`}>
    <button className="comment-avatar" onClick={() => navigate(`/${comment.username}`)}>
      {comment.avatar_url
        ? <img src={comment.avatar_url} alt={comment.username} />
        : <div className="comment-avatar-placeholder"><User size={14} /></div>}
    </button>
    <div className="comment-content-wrap">
      <div className="comment-header">
        {isReply && comment.parent_username ? (
          <span className="comment-reply-attribution">
            <button className="comment-username" onClick={() => navigate(`/${comment.username}`)}>
              @{comment.username}
            </button>
            <span className="comment-reply-arrow">›</span>
            <span className="comment-reply-receiver">@{comment.parent_username}</span>
          </span>
        ) : (
          <button className="comment-username" onClick={() => navigate(`/${comment.username}`)}>
            @{comment.username}
          </button>
        )}
        <span className="comment-time">{timeAgo(comment.created_at)}</span>
      </div>
      <p className="comment-text">{comment.content}</p>
      <div className="comment-actions">
        <button className={`comment-action${comment.liked_by_me ? ' liked' : ''}`} onClick={() => onLike(comment.id)}>
          <Heart size={13} fill={comment.liked_by_me ? 'currentColor' : 'none'} />
          {comment.like_count > 0 && <span>{comment.like_count}</span>}
        </button>
        <button className="comment-action" onClick={() => onReply(comment)}>
          <span>Reply</span>
        </button>
        {canDelete && (
          <button className="comment-action comment-action-delete" onClick={onDelete}>
            <Trash2 size={13} />
          </button>
        )}
      </div>
    </div>
  </div>
);

export default CommentSection;
