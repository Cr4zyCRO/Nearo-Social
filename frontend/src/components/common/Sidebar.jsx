// src/components/common/Sidebar.jsx
import { observer } from 'mobx-react-lite';
import { User, Bell, Home, LogOut, Edit, Users, Settings } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import authStore from '../../stores/authStore';
import notificationStore from '../../stores/notificationStore';

const Sidebar = observer(() => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = authStore.user;
  const isActive = (path) => location.pathname === path;

  const handleLogout = () => {
    authStore.logout();
    navigate('/auth');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-content">
        <div className="sidebar-logo">
          <div className="logo-icon">N</div>
        </div>

        <nav className="sidebar-nav">
          <button onClick={() => navigate('/')} className={`sidebar-item ${isActive('/') ? 'active' : ''}`}>
            <div className="sidebar-item-icon"><Home size={24} /></div>
            <span className="sidebar-item-text">Home</span>
          </button>

          {/* Notifications with badge */}
          <button onClick={() => navigate('/notifications')} className={`sidebar-item ${isActive('/notifications') ? 'active' : ''}`}>
            <div className="sidebar-item-icon sidebar-item-icon--relative">
              <Bell size={24} />
              {notificationStore.unreadCount > 0 && (
                <span className="notif-badge">
                  {notificationStore.unreadCount > 99 ? '99+' : notificationStore.unreadCount}
                </span>
              )}
            </div>
            <span className="sidebar-item-text">Notifications</span>
          </button>

          <button onClick={() => navigate('/create')} className={`sidebar-item ${isActive('/create') ? 'active' : ''}`}>
            <div className="sidebar-item-icon"><Edit size={24} /></div>
            <span className="sidebar-item-text">Create</span>
          </button>

          <button onClick={() => navigate('/socials')} className={`sidebar-item ${isActive('/socials') ? 'active' : ''}`}>
            <div className="sidebar-item-icon"><Users size={24} /></div>
            <span className="sidebar-item-text">Socials</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button onClick={handleLogout} className="sidebar-item sidebar-logout">
            <div className="sidebar-item-icon"><LogOut size={24} /></div>
            <span className="sidebar-item-text">Logout</span>
          </button>

          <div className="sidebar-user-card">
            <button onClick={() => navigate(`/${user?.username}`)} className="sidebar-user-info">
              <div className="sidebar-user-avatar">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt={user.username} />
                ) : (
                  <div className="sidebar-user-avatar-placeholder"><User size={20} /></div>
                )}
              </div>
              <div className="sidebar-user-details">
                <div className="sidebar-user-name">
                  {user?.first_name && user?.last_name
                    ? `${user.first_name} ${user.last_name}`
                    : user?.username}
                </div>
                <div className="sidebar-user-username">@{user?.username}</div>
              </div>
            </button>
            <button
              className="sidebar-settings-btn"
              onClick={() => navigate('/settings')}
              title="Settings"
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
});

export default Sidebar;