// src/components/socials/CirclesTab.jsx
import { useState, useEffect } from 'react';
import { Plus, Search, Users, Trash2, UserPlus, ArrowRight } from 'lucide-react';
import CircleCard from './CircleCard';
import CreateCircleModal from './CreateCircleModal';
import { API_BASE_URL } from '../../utils/constants';

const CirclesTab = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [circles, setCircles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [expandedCircle, setExpandedCircle] = useState(null);

  useEffect(() => {
    fetchCircles();
  }, []);

  const fetchCircles = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/circles/with-members`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCircles(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error fetching circles:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCircle = async (circleName, selectedFriends) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/circles`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: circleName,
          members: selectedFriends,
        }),
      });

      if (res.ok) {
        fetchCircles();
        setShowCreateModal(false);
      }
    } catch (e) {
      console.error('Error creating circle:', e);
    }
  };

  const handleAddMember = async (circleId, userId, refresh = false) => {
    if (refresh) { fetchCircles(); return; }
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/circles/${circleId}/members`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId }),
      });
      fetchCircles();
    } catch (e) {
      console.error('Error adding member:', e);
    }
  };

  const handleDeleteCircle = async (circleId) => {
    if (!confirm('Are you sure you want to delete this circle?')) return;

    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/circles/${circleId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setCircles(prev => prev.filter(c => c.id !== circleId));
    } catch (e) {
      console.error('Error deleting circle:', e);
    }
  };

  const handleRemoveMember = async (circleId, userId) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/circles/${circleId}/members/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchCircles();
    } catch (e) {
      console.error('Error removing member:', e);
    }
  };

  const handleMoveMember = async (circleId, userId, targetCircleId) => {
    try {
      const token = localStorage.getItem('token');
      
      // Remove from current circle
      await fetch(`${API_BASE_URL}/circles/${circleId}/members/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      // Add to target circle
      await fetch(`${API_BASE_URL}/circles/${targetCircleId}/members`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ user_id: userId }),
      });

      fetchCircles();
    } catch (e) {
      console.error('Error moving member:', e);
    }
  };

  const filteredCircles = circles.filter(c =>
    c.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="circles-tab">
      {/* Header */}
      <div className="circles-header">
        <div className="circles-search">
          <Search size={18} className="circles-search-icon" />
          <input
            type="text"
            placeholder="Search circles..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="circles-search-input"
          />
        </div>

        <button
          className="circles-create-btn"
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={18} />
          <span>Create Circle</span>
        </button>
      </div>

      {/* Circles List */}
      <div className="circles-list">
        {loading ? (
          <CirclesSkeleton />
        ) : filteredCircles.length === 0 ? (
          <div className="circles-empty">
            <div className="circles-empty-icon">⭕</div>
            <h3>
              {searchQuery ? 'No circles found' : 'No circles yet'}
            </h3>
            <p>
              {searchQuery
                ? 'Try a different search term.'
                : 'Create your first circle to organize your friends.'}
            </p>
            {!searchQuery && (
              <button
                className="circles-empty-btn"
                onClick={() => setShowCreateModal(true)}
              >
                <Plus size={18} />
                <span>Create Circle</span>
              </button>
            )}
          </div>
        ) : (
          filteredCircles.map(circle => (
            <CircleCard
              key={circle.id}
              circle={circle}
              isExpanded={expandedCircle === circle.id}
              onToggleExpand={() =>
                setExpandedCircle(prev => (prev === circle.id ? null : circle.id))
              }
              onDelete={() => handleDeleteCircle(circle.id)}
              onRemoveMember={(userId) => handleRemoveMember(circle.id, userId)}
              onMoveMember={(userId, targetId) => handleMoveMember(circle.id, userId, targetId)}
              onAddMember={handleAddMember}
              allCircles={circles}
            />
          ))
        )}
      </div>

      {/* Create Circle Modal */}
      {showCreateModal && (
        <CreateCircleModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateCircle}
        />
      )}
    </div>
  );
};

const CirclesSkeleton = () => (
  <div className="circles-skeleton">
    {[1, 2, 3].map(i => (
      <div key={i} className="circle-skeleton">
        <div className="circle-skeleton-header">
          <div className="circle-skeleton-icon" />
          <div className="circle-skeleton-info">
            <div className="circle-skeleton-line wide" />
            <div className="circle-skeleton-line narrow" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export default CirclesTab;