// src/components/post/PostActionsMenu.jsx
import { Edit, Trash2, Lock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const PostActionsMenu = ({ post, onEdit, onDelete, onMoveToCircle, onClose }) => {
  const menuRef = useRef(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const handleDeleteConfirm = async () => {
    setIsDeleting(true);
    try {
      await onDelete(post.id);
      onClose();
    } catch (e) {
      console.error(e);
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  if (showDeleteConfirm) {
    return (
      <div className="post-actions-menu post-actions-menu--confirm" ref={menuRef}>
        <p className="post-delete-confirm-text">Delete this post?</p>
        <div className="post-delete-confirm-actions">
          <button
            className="post-delete-btn post-delete-btn--cancel"
            onClick={() => setShowDeleteConfirm(false)}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            className="post-delete-btn post-delete-btn--confirm"
            onClick={handleDeleteConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="post-actions-menu" ref={menuRef}>
      <button className="post-action-item" onClick={() => { onEdit(post); onClose(); }}>
        <Edit size={16} />
        <span>Edit post</span>
      </button>

      <button className="post-action-item" onClick={() => { onMoveToCircle(post); onClose(); }}>
        <Lock size={16} />
        <span>{post.visibility === 'circles' ? 'Change circle' : 'Move to circle'}</span>
      </button>

      <button className="post-action-item delete" onClick={() => setShowDeleteConfirm(true)}>
        <Trash2 size={16} />
        <span>Delete post</span>
      </button>
    </div>
  );
};

export default PostActionsMenu;
