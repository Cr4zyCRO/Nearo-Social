// src/components/socials/FriendsTab.jsx
import { useState, useEffect } from 'react';
import { Search, UserPlus, UserCheck, Users } from 'lucide-react';
import FriendCard from './FriendCard';
import { API_BASE_URL } from '../../utils/constants';

const FriendsTab = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState('mutual'); // 'following', 'followers', 'mutual', 'requests'
  const [loading, setLoading] = useState(true);

  const [following, setFollowing] = useState([]);
  const [followers, setFollowers] = useState([]);
  const [mutual, setMutual] = useState([]);
  const [pendingSent, setPendingSent] = useState([]);
  const [pendingReceived, setPendingReceived] = useState([]);

  useEffect(() => {
    fetchFriends();
  }, []);

  const fetchFriends = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      
      // Fetch all friend lists
      const [followingRes, followersRes, mutualRes, requestsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/user/following`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/user/followers`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/user/mutual`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/user/follow-requests`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (followingRes.ok) setFollowing(await followingRes.json());
      if (followersRes.ok) setFollowers(await followersRes.json());
      if (mutualRes.ok) setMutual(await mutualRes.json());
      if (requestsRes.ok) {
        const requests = await requestsRes.json();
        setPendingSent(requests.sent || []);
        setPendingReceived(requests.received || []);
      }
    } catch (e) {
      console.error('Error fetching friends:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = (action, userId) => {
    // Refresh lists after action
    fetchFriends();
  };

  // Filter based on search
  const filterUsers = (users) => {
    if (!searchQuery.trim()) return users;
    const q = searchQuery.toLowerCase();
    return users.filter(u =>
      u.username?.toLowerCase().includes(q) ||
      u.first_name?.toLowerCase().includes(q) ||
      u.last_name?.toLowerCase().includes(q)
    );
  };

  const sections = [
    { id: 'mutual', label: 'Mutual Friends', icon: Users, count: mutual.length },
    { id: 'following', label: 'Following', icon: UserCheck, count: following.length },
    { id: 'followers', label: 'Followers', icon: UserPlus, count: followers.length },
  ];

  if (pendingReceived.length > 0 || pendingSent.length > 0) {
    sections.push({
      id: 'requests',
      label: 'Requests',
      icon: UserPlus,
      count: pendingReceived.length + pendingSent.length,
      badge: pendingReceived.length > 0,
    });
  }

  const currentData = {
    mutual: filterUsers(mutual),
    following: filterUsers(following),
    followers: filterUsers(followers),
    requests: [...filterUsers(pendingSent), ...filterUsers(pendingReceived)],
  };

  const currentList = currentData[activeSection] || [];

  return (
    <div className="friends-tab">
      {/* Search Bar */}
      <div className="friends-search">
        <Search size={18} className="friends-search-icon" />
        <input
          type="text"
          placeholder="Search friends..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="friends-search-input"
        />
      </div>

      {/* Section Tabs */}
      <div className="friends-sections">
        {sections.map(section => (
          <button
            key={section.id}
            className={`friends-section-btn ${activeSection === section.id ? 'active' : ''}`}
            onClick={() => setActiveSection(section.id)}
          >
            <section.icon size={18} />
            <span>{section.label}</span>
            <span className={`friends-section-count ${section.badge ? 'badge' : ''}`}>
              {section.count}
            </span>
          </button>
        ))}
      </div>

      {/* Friends List */}
      <div className="friends-list">
        {loading ? (
          <FriendsSkeleton />
        ) : currentList.length === 0 ? (
          <div className="friends-empty">
            <div className="friends-empty-icon">
              {activeSection === 'mutual' && '👥'}
              {activeSection === 'following' && '➡️'}
              {activeSection === 'followers' && '⬅️'}
              {activeSection === 'requests' && '✉️'}
            </div>
            <h3>
              {activeSection === 'mutual' && 'No mutual friends yet'}
              {activeSection === 'following' && 'Not following anyone'}
              {activeSection === 'followers' && 'No followers yet'}
              {activeSection === 'requests' && 'No pending requests'}
            </h3>
            <p>
              {activeSection === 'mutual' && `When you and others follow each other, they'll appear here.`}
              {activeSection === 'following' && 'Start following people to see them here.'}
              {activeSection === 'followers' && `When people follow you, they'll show up here.`}
              {activeSection === 'requests' && 'Follow requests will appear here.'}
            </p>
          </div>
        ) : (
          <>
            {/* Requests section has two subsections */}
            {activeSection === 'requests' ? (
              <>
                {pendingReceived.length > 0 && (
                  <div className="friends-subsection">
                    <h4 className="friends-subsection-title">Received Requests</h4>
                    {filterUsers(pendingReceived).map(user => (
                      <FriendCard
                        key={user.id}
                        user={user}
                        type="pending-received"
                        onAction={handleAction}
                      />
                    ))}
                  </div>
                )}
                {pendingSent.length > 0 && (
                  <div className="friends-subsection">
                    <h4 className="friends-subsection-title">Sent Requests</h4>
                    {filterUsers(pendingSent).map(user => (
                      <FriendCard
                        key={user.id}
                        user={user}
                        type="pending-sent"
                        onAction={handleAction}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              currentList.map(user => (
                <FriendCard
                  key={user.id}
                  user={user}
                  type={activeSection}
                  onAction={handleAction}
                />
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
};

const FriendsSkeleton = () => (
  <div className="friends-skeleton">
    {[1, 2, 3, 4].map(i => (
      <div key={i} className="friend-skeleton">
        <div className="friend-skeleton-avatar" />
        <div className="friend-skeleton-info">
          <div className="friend-skeleton-line wide" />
          <div className="friend-skeleton-line narrow" />
        </div>
      </div>
    ))}
  </div>
);

export default FriendsTab;