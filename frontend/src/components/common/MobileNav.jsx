// src/components/common/MobileNav.jsx
import { observer } from 'mobx-react-lite';
import { Home, Bell, Edit, Users, User } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import authStore from '../../stores/authStore';
import notificationStore from '../../stores/notificationStore';

const MobileNav = observer(() => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = authStore.user;
  const isActive = (path) => path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <nav className="mobile-nav">
      <button onClick={() => navigate('/')} className={`mobile-nav-item ${isActive('/') ? 'active' : ''}`}>
        <Home size={24} />
        <span>Home</span>
      </button>

      {/* Notifications with badge */}
      <button onClick={() => navigate('/notifications')} className={`mobile-nav-item ${isActive('/notifications') ? 'active' : ''}`}>
        <div className="mobile-nav-icon-wrap">
          <Bell size={24} />
          {notificationStore.unreadCount > 0 && (
            <span className="notif-badge">
              {notificationStore.unreadCount > 99 ? '99+' : notificationStore.unreadCount}
            </span>
          )}
        </div>
        <span>Alerts</span>
      </button>

      <button onClick={() => navigate('/create')} className={`mobile-nav-item ${isActive('/create') ? 'active' : ''}`}>
        <Edit size={24} />
        <span>Create</span>
      </button>

      <button onClick={() => navigate('/socials')} className={`mobile-nav-item ${isActive('/socials') ? 'active' : ''}`}>
        <Users size={24} />
        <span>Socials</span>
      </button>

      <button onClick={() => navigate(`/${user?.username}`)} className={`mobile-nav-item ${isActive(`/${user?.username}`) ? 'active' : ''}`}>
        {user?.avatar_url ? (
          <img src={user.avatar_url} alt={user.username} className="mobile-nav-avatar" />
        ) : (
          <div className="mobile-nav-avatar-placeholder"><User size={16} /></div>
        )}
        <span>Profile</span>
      </button>

    </nav>
  );
});

export default MobileNav;