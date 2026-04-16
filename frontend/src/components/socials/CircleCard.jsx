// src/components/socials/CircleCard.jsx
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown, Trash2, User, X, Edit2, Search, UserPlus, Loader, Check
} from 'lucide-react';
import { API_BASE_URL } from '../../utils/constants';

const CircleCard = ({
  circle,
  isExpanded,
  onToggleExpand,
  onDelete,
  onRemoveMember,
  onMoveMember,
  onAddMember,
  allCircles,
}) => {
  const navigate = useNavigate();
  const [memberSearch, setMemberSearch] = useState('');

  // Add-user panel state
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [addResults, setAddResults] = useState([]);
  const [addLoading, setAddLoading] = useState(false);
  const addSearchRef = useRef(null);

  // Edit-member circles modal state
  const [editingMember, setEditingMember] = useState(null); // member object
  const [editCircles, setEditCircles] = useState([]);        // all circles (from allCircles prop)
  const [editSaving, setEditSaving] = useState(false);

  const otherCircles = allCircles.filter(c => c.id !== circle.id);

  // Search mutual friends when typing in the add panel
  useEffect(() => {
    if (!showAddPanel) return;
    if (!addSearch.trim()) { setAddResults([]); return; }

    const timer = setTimeout(async () => {
      setAddLoading(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/user/mutual?q=${encodeURIComponent(addSearch)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          // Filter out members already in this circle
          const memberIds = new Set((circle.members || []).map(m => m.id));
          setAddResults(data.filter(u => !memberIds.has(u.id)));
        }
      } catch (e) {
        console.error(e);
      } finally {
        setAddLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [addSearch, showAddPanel, circle.members]);

  const handleOpenAddPanel = () => {
    setShowAddPanel(true);
    setAddSearch('');
    setAddResults([]);
    setTimeout(() => addSearchRef.current?.focus(), 50);
  };

  const handleAddUser = async (userId) => {
    await onAddMember(circle.id, userId);
    // Remove from results so it disappears from the list
    setAddResults(prev => prev.filter(u => u.id !== userId));
  };

  // Open the "edit which circles this member belongs to" modal
  const handleEditMember = (member) => {
    setEditingMember(member);
    // Pre-select circles this member is already in
    const memberCircles = allCircles
      .filter(c => (c.members || []).some(m => m.id === member.id))
      .map(c => c.id);
    setEditCircles(memberCircles);
  };

  const toggleEditCircle = (circleId) => {
    setEditCircles(prev =>
      prev.includes(circleId) ? prev.filter(id => id !== circleId) : [...prev, circleId]
    );
  };

  const handleSaveEditMember = async () => {
    if (!editingMember) return;
    setEditSaving(true);
    try {
      const token = localStorage.getItem('token');
      const currentCircles = allCircles
        .filter(c => (c.members || []).some(m => m.id === editingMember.id))
        .map(c => c.id);

      const toAdd = editCircles.filter(id => !currentCircles.includes(id));
      const toRemove = currentCircles.filter(id => !editCircles.includes(id));

      await Promise.all([
        ...toAdd.map(cid =>
          fetch(`${API_BASE_URL}/circles/${cid}/members`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: editingMember.id }),
          })
        ),
        ...toRemove.map(cid =>
          fetch(`${API_BASE_URL}/circles/${cid}/members/${editingMember.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          })
        ),
      ]);

      // Notify parent to re-fetch circles
      onAddMember(null, null, true); // signal: refresh
    } catch (e) {
      console.error(e);
    } finally {
      setEditSaving(false);
      setEditingMember(null);
    }
  };

  const displayedMembers = (circle.members || []).filter(m =>
    !memberSearch ||
    m.username?.toLowerCase().includes(memberSearch.toLowerCase()) ||
    `${m.first_name} ${m.last_name}`.toLowerCase().includes(memberSearch.toLowerCase())
  );

  return (
    <div className={`circle-card ${isExpanded ? 'expanded' : ''}`}>
      {/* Circle Header */}
      <div className="circle-card-header">
        <button className="circle-card-expand" onClick={onToggleExpand}>
          <div className="circle-card-icon">
            <div className="circle-card-icon-ring" />
          </div>
          <div className="circle-card-info">
            <h3 className="circle-card-name">{circle.name}</h3>
            <p className="circle-card-count">
              {circle.members?.length || 0} member{circle.members?.length !== 1 ? 's' : ''}
            </p>
          </div>
          <ChevronDown
            size={20}
            className={`circle-card-chevron ${isExpanded ? 'rotated' : ''}`}
          />
        </button>

        <button
          className="circle-card-delete"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          title="Delete circle"
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* Expanded: search + add + members list */}
      {isExpanded && (
        <div className="circle-card-members">
          {/* Toolbar: search members + add button */}
          <div className="circle-members-toolbar">
            <div className="circle-members-search">
              <Search size={14} className="circle-members-search-icon" />
              <input
                type="text"
                placeholder="Search members..."
                value={memberSearch}
                onChange={e => setMemberSearch(e.target.value)}
                className="circle-members-search-input"
              />
            </div>
            <button
              className="circle-members-add-btn"
              onClick={handleOpenAddPanel}
              title="Add member"
            >
              <UserPlus size={16} />
              <span>Add</span>
            </button>
          </div>

          {/* Add-user search panel */}
          {showAddPanel && (
            <div className="circle-add-panel">
              <div className="circle-add-panel-header">
                <span>Add mutual friend</span>
                <button onClick={() => setShowAddPanel(false)}><X size={14} /></button>
              </div>
              <div className="circle-add-search-wrap">
                <Search size={14} className="circle-add-search-icon" />
                <input
                  ref={addSearchRef}
                  type="text"
                  placeholder="Search by name or username..."
                  value={addSearch}
                  onChange={e => setAddSearch(e.target.value)}
                  className="circle-add-search-input"
                />
              </div>
              <div className="circle-add-results">
                {addLoading ? (
                  <div className="circle-add-status"><Loader size={14} className="spinning" /> Searching…</div>
                ) : addSearch && addResults.length === 0 ? (
                  <div className="circle-add-status">No mutual friends found</div>
                ) : addResults.map(u => (
                  <div key={u.id} className="circle-add-result">
                    <div className="circle-add-result-avatar">
                      {u.avatar_url
                        ? <img src={u.avatar_url} alt={u.username} />
                        : <div className="circle-add-result-avatar-ph"><User size={14} /></div>
                      }
                    </div>
                    <div className="circle-add-result-info">
                      <span className="circle-add-result-name">{u.first_name} {u.last_name}</span>
                      <span className="circle-add-result-username">@{u.username}</span>
                    </div>
                    <button
                      className="circle-add-result-btn"
                      onClick={() => handleAddUser(u.id)}
                    >
                      <UserPlus size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Members list */}
          {displayedMembers.length > 0 ? (
            displayedMembers.map(member => (
              <div key={member.id} className="circle-member">
                <button
                  className="circle-member-avatar"
                  onClick={() => navigate(`/${member.username}`)}
                >
                  {member.avatar_url ? (
                    <img src={member.avatar_url} alt={member.username} />
                  ) : (
                    <div className="circle-member-avatar-placeholder">
                      <User size={16} />
                    </div>
                  )}
                </button>

                <div className="circle-member-info">
                  <button
                    className="circle-member-name"
                    onClick={() => navigate(`/${member.username}`)}
                  >
                    {member.first_name} {member.last_name}
                  </button>
                  <p className="circle-member-username">@{member.username}</p>
                </div>

                <div className="circle-member-actions">
                  {/* Edit which circles this member belongs to */}
                  <button
                    className="circle-member-action-btn"
                    onClick={() => handleEditMember(member)}
                    title="Edit circles"
                  >
                    <Edit2 size={14} />
                    <span>Edit</span>
                  </button>

                  {/* Remove from this circle */}
                  <button
                    className="circle-member-action-btn remove"
                    onClick={() => onRemoveMember(member.id)}
                    title="Remove from circle"
                  >
                    <X size={14} />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="circle-members-empty">
              {memberSearch
                ? <p>No members match "{memberSearch}"</p>
                : <p>No members in this circle yet.</p>
              }
            </div>
          )}
        </div>
      )}

      {/* Edit member circles modal */}
      {editingMember && (
        <div className="circle-edit-member-backdrop" onClick={() => setEditingMember(null)}>
          <div className="circle-edit-member-modal" onClick={e => e.stopPropagation()}>
            <div className="circle-edit-member-header">
              <div className="circle-edit-member-title">
                <span>Edit circles for</span>
                <strong>@{editingMember.username}</strong>
              </div>
              <button className="circle-edit-member-close" onClick={() => setEditingMember(null)}>
                <X size={18} />
              </button>
            </div>

            <p className="circle-edit-member-hint">
              Select which circles this person should belong to.
            </p>

            <ul className="circle-edit-member-list">
              {allCircles.map(c => (
                <li key={c.id}>
                  <label className="circle-edit-member-item">
                    <input
                      type="checkbox"
                      checked={editCircles.includes(c.id)}
                      onChange={() => toggleEditCircle(c.id)}
                    />
                    <span className="circle-edit-member-circle-name">{c.name}</span>
                    <span className="circle-edit-member-circle-count">
                      {c.members?.length || 0} member{c.members?.length !== 1 ? 's' : ''}
                    </span>
                  </label>
                </li>
              ))}
            </ul>

            <div className="circle-edit-member-footer">
              <button
                className="circle-edit-btn circle-edit-btn--cancel"
                onClick={() => setEditingMember(null)}
                disabled={editSaving}
              >
                Cancel
              </button>
              <button
                className="circle-edit-btn circle-edit-btn--save"
                onClick={handleSaveEditMember}
                disabled={editSaving}
              >
                {editSaving ? <><Loader size={14} className="spinning" /> Saving…</> : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CircleCard;
