import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Filter, Check } from 'lucide-react';
import Sidebar from '../components/common/Sidebar';
import MobileNav from '../components/common/MobileNav';
import NotificationItem from '../components/notifications/NotificationItem';
import notificationStore from '../stores/notificationStore';

function groupByDate(notifications) {
  const now            = new Date();
  const todayStart     = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;
  const weekAgoStart   = todayStart - 7 * 86400000;
  const groups = { today: [], yesterday: [], thisWeek: [], older: [] };
  notifications.forEach(n => {
    const t = new Date(n.created_at).getTime();
    if      (t >= todayStart)     groups.today.push(n);
    else if (t >= yesterdayStart) groups.yesterday.push(n);
    else if (t >= weekAgoStart)   groups.thisWeek.push(n);
    else                          groups.older.push(n);
  });
  return groups;
}

const FILTERS = [
  { value: 'all',      label: 'All' },
  { value: 'likes',    label: 'Likes',    types: ['LIKE_POST', 'LIKE_COMMENT'] },
  { value: 'comments', label: 'Comments', types: ['COMMENT_ON_POST', 'REPLY_TO_COMMENT'] },
  { value: 'follows',  label: 'Follows',  types: ['NEW_FOLLOWER', 'FOLLOW_REQUEST', 'FOLLOW_ACCEPTED'] },
  { value: 'posts',    label: 'Posts',    types: ['NEW_POST_FROM_FOLLOWED'] },
];

const NotificationsPage = observer(() => {
  const [filter,         setFilter]         = useState('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [markingAll,     setMarkingAll]     = useState(false);

  useEffect(() => {
    notificationStore.fetchNotifications();
  }, []);

  const handleMarkAllAsSeen = async () => {
    setMarkingAll(true);
    await notificationStore.markAllAsSeen(); // ✅ updates store + badge
    setMarkingAll(false);
  };

  const filtered = notificationStore.notifications.filter(n => {
    if (filter === 'all') return true;
    return FILTERS.find(o => o.value === filter)?.types?.includes(n.type);
  });

  const groups    = groupByDate(filtered);
  const curFilter = FILTERS.find(o => o.value === filter);

  const renderGroup = (label, items) =>
    items.length > 0 && (
      <div className="notifs-group">
        <div className="notifs-divider"><span>{label}</span></div>
        {items.map(n => (
          <NotificationItem key={n.id} notification={n} />
        ))}
      </div>
    );

  return (
    <div className="page">
      <Sidebar />
      <main className="page-with-sidebar">
        <div className="notifs-container">

          <div className="notifs-header">
            <div className="notifs-header-left">
              <h1 className="notifs-title">Notifications</h1>
              {notificationStore.unreadCount > 0 && (
                <span className="notifs-unread-badge">{notificationStore.unreadCount}</span>
              )}
            </div>

            <div className="notifs-header-right">
              {/* ✅ Mark all as read button */}
              {notificationStore.unreadCount > 0 && (
                <button
                  className="notifs-mark-all-btn"
                  onClick={handleMarkAllAsSeen}
                  disabled={markingAll}
                >
                  <Check size={15} />
                  <span>Mark all read</span>
                </button>
              )}

              <div className="notifs-filter-wrap">
                <button
                  className="notifs-filter-btn"
                  onClick={() => setShowFilterMenu(!showFilterMenu)}
                >
                  <Filter size={15} />
                  <span>{curFilter.label}</span>
                </button>
                {showFilterMenu && (
                  <div className="notifs-filter-menu">
                    {FILTERS.map(opt => (
                      <button
                        key={opt.value}
                        className={`notifs-filter-option ${filter === opt.value ? 'active' : ''}`}
                        onClick={() => { setFilter(opt.value); setShowFilterMenu(false); }}
                      >
                        {opt.label}
                        {filter === opt.value && <Check size={13} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {notificationStore.loading ? (
            <NotifsSkeleton />
          ) : filtered.length === 0 ? (
            <div className="notifs-empty">
              <div className="notifs-empty-icon">🔔</div>
              <h3>No notifications yet</h3>
              <p>When people interact with your posts, you'll see it here.</p>
            </div>
          ) : (
            <div className="notifs-list">
              {renderGroup('Today',     groups.today)}
              {renderGroup('Yesterday', groups.yesterday)}
              {renderGroup('This week', groups.thisWeek)}
              {renderGroup('Older',     groups.older)}
            </div>
          )}
        </div>
      </main>
      <MobileNav />
    </div>
  );
});

const NotifsSkeleton = () => (
  <div className="notifs-skeleton">
    {[1,2,3,4,5].map(i => (
      <div key={i} className="notif-skeleton">
        <div className="notif-skeleton-icon" />
        <div className="notif-skeleton-avatar" />
        <div className="notif-skeleton-content">
          <div className="notif-skeleton-line wide" />
          <div className="notif-skeleton-line narrow" />
        </div>
      </div>
    ))}
  </div>
);

export default NotificationsPage;