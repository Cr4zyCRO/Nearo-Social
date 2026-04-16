// src/components/socials/FriendCard.jsx
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, UserPlus, UserMinus, UserCheck, X, Check, Circle as CircleIcon, Search, Loader } from 'lucide-react';
import { API_BASE_URL } from '../../utils/constants';

const FriendCard = ({ user, type, onAction }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showCircleMenu, setShowCircleMenu] = useState(false);
  const [circles, setCircles] = useState([]);
  const [circlesLoading, setCirclesLoading] = useState(false);
  const [circleSearch, setCircleSearch] = useState('');
  const [savingCircleId, setSavingCircleId] = useState(null);
  const menuRef = useRef(null);

  // Close menu on outside click
  useEffect(() => {
    if (!showCircleMenu) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowCircleMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showCircleMenu]);

  const openCircleMenu = async () => {
    setShowCircleMenu(true);
    setCircleSearch('');
    setCirclesLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/circles/with-members`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setCircles(await res.json());
    } catch (e) {
      console.error(e);
    } finally {
      setCirclesLoading(false);
    }
  };

  const handleAddToCircle = async (circleId) => {
    setSavingCircleId(circleId);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/circles/${circleId}/members`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id }),
      });
      // Mark the circle as containing this user optimistically
      setCircles(prev => prev.map(c =>
        c.id === circleId
          ? { ...c, members: [...(c.members || []), { id: user.id, username: user.username }] }
          : c
      ));
    } catch (e) {
      console.error(e);
    } finally {
      setSavingCircleId(null);
    }
  };

  const handleRemoveFromCircle = async (circleId) => {
    setSavingCircleId(circleId);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/circles/${circleId}/members/${user.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setCircles(prev => prev.map(c =>
        c.id === circleId
          ? { ...c, members: (c.members || []).filter(m => m.id !== user.id) }
          : c
      ));
    } catch (e) {
      console.error(e);
    } finally {
      setSavingCircleId(null);
    }
  };

  const handleFollow = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/user/${user.id}/follow`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      onAction?.('follow', user.id);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleUnfollow = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/user/${user.id}/unfollow`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      onAction?.('unfollow', user.id);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleAcceptRequest = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/user/${user.id}/follow/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      onAction?.('accept', user.id);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleDeclineRequest = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/user/${user.id}/follow/decline`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      onAction?.('decline', user.id);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const filteredCircles = circles.filter(c =>
    c.name?.toLowerCase().includes(circleSearch.toLowerCase())
  );

  return (
    <div className="friend-card">
      <button
        className="friend-card-avatar"
        onClick={() => navigate(`/${user.username}`)}
      >
        {user.avatar_url ? (
          <img src={user.avatar_url} alt={user.username} />
        ) : (
          <div className="friend-card-avatar-placeholder">
            <User size={20} />
          </div>
        )}
      </button>

      <div className="friend-card-info">
        <button
          className="friend-card-name"
          onClick={() => navigate(`/${user.username}`)}
        >
          {user.first_name} {user.last_name}
        </button>
        <p className="friend-card-username">@{user.username}</p>
        {user.mutual_friends > 0 && (
          <p className="friend-card-mutual">
            {user.mutual_friends} mutual friend{user.mutual_friends !== 1 ? 's' : ''}
          </p>
        )}
      </div>

      <div className="friend-card-actions" style={{ position: 'relative' }}>
        {type === 'following' && (
          <button
            className="friend-card-btn secondary"
            onClick={handleUnfollow}
            disabled={loading}
          >
            <UserMinus size={16} />
            <span>Unfollow</span>
          </button>
        )}

        {type === 'followers' && (
          <button
            className="friend-card-btn primary"
            onClick={handleFollow}
            disabled={loading}
          >
            <UserPlus size={16} />
            <span>Follow Back</span>
          </button>
        )}

        {type === 'mutual' && (
          <>
            <button
              className="friend-card-btn secondary"
              onClick={handleUnfollow}
              disabled={loading}
            >
              <UserMinus size={16} />
              <span>Unfollow</span>
            </button>
            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                className="friend-card-btn circle"
                onClick={openCircleMenu}
              >
                <CircleIcon size={16} />
                <span>Circles</span>
              </button>

              {showCircleMenu && (
                <div className="friend-circle-menu">
                  <div className="friend-circle-menu-header">
                    <span>Add to circle</span>
                    <button className="friend-circle-menu-close" onClick={() => setShowCircleMenu(false)}>
                      <X size={16} />
                    </button>
                  </div>

                  <div className="friend-circle-menu-search">
                    <Search size={14} className="friend-circle-search-icon" />
                    <input
                      type="text"
                      placeholder="Search circles..."
                      value={circleSearch}
                      onChange={e => setCircleSearch(e.target.value)}
                      className="friend-circle-search-input"
                      autoFocus
                    />
                  </div>

                  <div className="friend-circle-menu-list">
                    {circlesLoading ? (
                      <div className="friend-circle-loading">
                        <Loader size={16} className="spinning" />
                        <span>Loading...</span>
                      </div>
                    ) : filteredCircles.length === 0 ? (
                      <div className="friend-circle-empty">
                        {circleSearch ? 'No circles match' : 'No circles yet'}
                      </div>
                    ) : (
                      filteredCircles.map(circle => {
                        const isMember = (circle.members || []).some(m => m.id === user.id);
                        const isSaving = savingCircleId === circle.id;
                        return (
                          <button
                            key={circle.id}
                            className={`friend-circle-item ${isMember ? 'in-circle' : ''}`}
                            onClick={() => isMember ? handleRemoveFromCircle(circle.id) : handleAddToCircle(circle.id)}
                            disabled={isSaving}
                          >
                            <div className="friend-circle-item-info">
                              <span className="friend-circle-item-name">{circle.name}</span>
                              <span className="friend-circle-item-count">
                                {circle.members?.length || 0} member{circle.members?.length !== 1 ? 's' : ''}
                              </span>
                            </div>
                            {isSaving ? (
                              <Loader size={14} className="spinning" />
                            ) : isMember ? (
                              <Check size={14} className="friend-circle-item-check" />
                            ) : (
                              <UserPlus size={14} className="friend-circle-item-add" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {type === 'pending-sent' && (
          <button
            className="friend-card-btn secondary"
            onClick={handleUnfollow}
            disabled={loading}
          >
            <X size={16} />
            <span>Revoke</span>
          </button>
        )}

        {type === 'pending-received' && (
          <>
            <button
              className="friend-card-btn primary"
              onClick={handleAcceptRequest}
              disabled={loading}
            >
              <Check size={16} />
              <span>Accept</span>
            </button>
            <button
              className="friend-card-btn secondary"
              onClick={handleDeclineRequest}
              disabled={loading}
            >
              <X size={16} />
              <span>Decline</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default FriendCard;
