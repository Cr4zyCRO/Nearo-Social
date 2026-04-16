// src/components/socials/CreateCircleModal.jsx
import { useState, useEffect } from 'react';
import { X, Search, User, Check } from 'lucide-react';
import { API_BASE_URL } from '../../utils/constants';

const CreateCircleModal = ({ onClose, onCreate }) => {
  const [circleName, setCircleName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [mutualFriends, setMutualFriends] = useState([]);
  const [selectedFriends, setSelectedFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    // Prevent body scroll
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    fetchMutualFriends();
  }, []);

  const fetchMutualFriends = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/user/mutual`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setMutualFriends(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!circleName.trim()) {
      alert('Please enter a circle name');
      return;
    }

    setCreating(true);
    try {
      await onCreate(circleName.trim(), selectedFriends);
    } catch (e) {
      console.error(e);
    } finally {
      setCreating(false);
    }
  };

  const toggleFriend = (friendId) => {
    setSelectedFriends(prev =>
      prev.includes(friendId)
        ? prev.filter(id => id !== friendId)
        : [...prev, friendId]
    );
  };

  const filteredFriends = mutualFriends.filter(f =>
    f.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.last_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="create-circle-modal-overlay" onClick={onClose}>
      <div className="create-circle-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="create-circle-modal-header">
          <h2>Create New Circle</h2>
          <button className="create-circle-modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Circle Name Input */}
        <div className="create-circle-modal-body">
          <div className="create-circle-input-group">
            <label htmlFor="circle-name">Circle Name</label>
            <input
              id="circle-name"
              type="text"
              placeholder="e.g., Close Friends, Work, Family..."
              value={circleName}
              onChange={e => setCircleName(e.target.value)}
              className="create-circle-input"
              maxLength={50}
              autoFocus
            />
          </div>

          {/* Members Selection */}
          <div className="create-circle-members-section">
            <label>Add Members (Optional)</label>
            
            {/* Search */}
            <div className="create-circle-search">
              <Search size={16} className="create-circle-search-icon" />
              <input
                type="text"
                placeholder="Search mutual friends..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="create-circle-search-input"
              />
            </div>

            {/* Friends List */}
            <div className="create-circle-friends-list">
              {loading ? (
                <p className="create-circle-loading">Loading friends...</p>
              ) : filteredFriends.length === 0 ? (
                <p className="create-circle-empty">
                  {searchQuery ? 'No friends found.' : 'No mutual friends yet.'}
                </p>
              ) : (
                filteredFriends.map(friend => {
                  const isSelected = selectedFriends.includes(friend.id);
                  return (
                    <label
                      key={friend.id}
                      className={`create-circle-friend-item ${isSelected ? 'selected' : ''}`}
                    >
                      <div className="create-circle-friend-avatar">
                        {friend.avatar_url ? (
                          <img src={friend.avatar_url} alt={friend.username} />
                        ) : (
                          <div className="create-circle-friend-avatar-placeholder">
                            <User size={16} />
                          </div>
                        )}
                      </div>

                      <div className="create-circle-friend-info">
                        <p className="create-circle-friend-name">
                          {friend.first_name} {friend.last_name}
                        </p>
                        <p className="create-circle-friend-username">@{friend.username}</p>
                      </div>

                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleFriend(friend.id)}
                        className="create-circle-friend-checkbox"
                      />
                      <div className="create-circle-friend-check">
                        <Check size={14} />
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Selected count */}
          {selectedFriends.length > 0 && (
            <p className="create-circle-selected-count">
              {selectedFriends.length} friend{selectedFriends.length !== 1 ? 's' : ''} selected
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="create-circle-modal-footer">
          <button className="create-circle-btn-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            className="create-circle-btn-create"
            onClick={handleSubmit}
            disabled={!circleName.trim() || creating}
          >
            {creating ? 'Creating...' : 'Create Circle'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateCircleModal;