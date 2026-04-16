import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { observer } from 'mobx-react-lite';
import { User, Edit, Heart, Image, Lock, Grid, UserPlus, UserCheck, UserX, Clock, Check, X, ChevronDown } from 'lucide-react';
import Sidebar from '../components/common/Sidebar';
import MobileNav from '../components/common/MobileNav';
import PostCard from '../components/feed/PostCard';
import PostDetailOverlay from '../components/post/PostDetailOverlay';
import authStore from '../stores/authStore';
import { API_BASE_URL } from '../utils/constants';

const ProfilePage = observer(() => {
  const { username } = useParams();
  const navigate     = useNavigate();

  const [profile,      setProfile]      = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [activeTab,    setActiveTab]    = useState('posts');
  const [inCircle,     setInCircle]     = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [posts,        setPosts]        = useState([]);
  const [likedPosts,   setLikedPosts]   = useState([]);
  const [circlePosts,  setCirclePosts]  = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [followStatus,    setFollowStatus]    = useState(null);
  const [followLoading,   setFollowLoading]   = useState(false);
  const [incomingRequest, setIncomingRequest] = useState(null); // null | 'pending' | 'accepted' | 'declined'
  const [requestLoading,  setRequestLoading]  = useState(false);

  // Circle filter state (Circles tab)
  const [circleFilter,  setCircleFilter]  = useState([]);
  const [filterOpen,    setFilterOpen]    = useState(false);
  const filterRef = useRef(null);

  const isOwnProfile = authStore.user?.username === username;

  // Close circle filter dropdown when clicking outside
  useEffect(() => {
    if (!filterOpen) return;
    const handler = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [filterOpen]);

  // ── Fetch profile ─────────────────────────────────────────
  useEffect(() => {
    setActiveTab('posts');
    setCircleFilter([]);
    setPosts([]);
    setLikedPosts([]);
    setCirclePosts([]);
    setFollowStatus(null);
    setProfile(null);

    const run = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');

        const res = await fetch(`${API_BASE_URL}/user/profile/${username}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Not found');
        const profileData = await res.json(); // ✅ use local var, not stale state
        setProfile(profileData);

        if (!isOwnProfile) {
          // Circle check
          try {
            const cr = await fetch(`${API_BASE_URL}/circles/shared/${username}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (cr.ok) {
              const cd = await cr.json();
              setInCircle(cd.inCircle ?? false);
            }
          } catch { setInCircle(false); }

          // ✅ Follow status — use profileData.id, not profile?.id
          try {
            const fr = await fetch(`${API_BASE_URL}/user/follow-status/${profileData.id}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (fr.ok) {
              const fd = await fr.json();
              setFollowStatus(fd.status);   // null | 'pending' | 'accepted'
              setIncomingRequest(fd.incoming); // null | 'pending' | 'accepted'
            }
          } catch { setFollowStatus(null); setIncomingRequest(null); }
        }
      } catch (err) {
        console.error(err);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [username]);

  // ── Fetch posts ───────────────────────────────────────────
  useEffect(() => {
    if (!profile) return;

    // Don't fetch posts for private profiles we don't follow
    const isPrivateAndBlocked = profile.is_private && !isOwnProfile && followStatus !== 'accepted';
    if (isPrivateAndBlocked) {
      setPostsLoading(false);
      return;
    }

    const fetchPosts = async () => {
      setPostsLoading(true);
      const token = localStorage.getItem('token');

      try {
        const postsRes = await fetch(`${API_BASE_URL}/posts/${username}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (postsRes.ok) setPosts(await postsRes.json());

        if (isOwnProfile) {
          const likedRes = await fetch(`${API_BASE_URL}/posts/liked/${username}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (likedRes.ok) setLikedPosts(await likedRes.json());
        }

        if (isOwnProfile || inCircle) {
          const circleRes = await fetch(`${API_BASE_URL}/circles/posts/${username}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (circleRes.ok) setCirclePosts(await circleRes.json());
        }
      } catch (err) {
        console.error('Error fetching posts:', err);
      } finally {
        setPostsLoading(false);
      }
    };

    fetchPosts();
  }, [profile, username, isOwnProfile, inCircle, followStatus]);

  // ── Follow / Unfollow ─────────────────────────────────────
  const handleFollow = async () => {
    if (!profile) return;
    setFollowLoading(true);
    try {
      const token = localStorage.getItem('token');

      if (followStatus === 'accepted' || followStatus === 'pending') {
        // Unfollow or cancel request
        await fetch(`${API_BASE_URL}/user/${profile.id}/unfollow`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        setFollowStatus(null);
        if (followStatus === 'accepted') {
          setProfile(prev => ({ ...prev, follower_count: Math.max(0, (prev.follower_count ?? 1) - 1) }));
        }
      } else {
        // Follow
        const res = await fetch(`${API_BASE_URL}/user/${profile.id}/follow`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        const newStatus = data.message?.includes('pending') ? 'pending' : 'accepted';
        setFollowStatus(newStatus);
        if (newStatus === 'accepted') {
          setProfile(prev => ({ ...prev, follower_count: (prev.follower_count ?? 0) + 1 }));
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFollowLoading(false);
    }
  };

  // ── Accept / Decline incoming follow request ──────────────
  const handleAcceptRequest = async () => {
    if (!profile || requestLoading) return;
    setRequestLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/user/${profile.id}/follow/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setIncomingRequest('accepted');
        setProfile(prev => prev ? { ...prev, follower_count: (prev.follower_count ?? 0) + 1 } : prev);
      }
    } catch (err) { console.error(err); }
    finally { setRequestLoading(false); }
  };

  const handleDeclineRequest = async () => {
    if (!profile || requestLoading) return;
    setRequestLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/user/${profile.id}/follow/decline`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setIncomingRequest('declined');
    } catch (err) { console.error(err); }
    finally { setRequestLoading(false); }
  };

  // ── Like / Delete ─────────────────────────────────────────
  const handleLikeToggle = useCallback((postId, nowLiked) => {
    const update = list => list.map(p => p.id === postId ? { ...p, liked_by_me: nowLiked } : p);
    setPosts(update);
    setLikedPosts(update);
    setCirclePosts(update);
  }, []);

  const handlePostDelete = async (postId) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/posts/${postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setPosts(prev => prev.filter(p => p.id !== postId));
      setLikedPosts(prev => prev.filter(p => p.id !== postId));
      setCirclePosts(prev => prev.filter(p => p.id !== postId));
      setSelectedPost(null);
      // Decrement post_count in profile stats
      if (isOwnProfile) {
        setProfile(prev => prev ? { ...prev, post_count: Math.max((prev.post_count ?? 1) - 1, 0) } : prev);
      }
    } catch (e) {
      console.error('Error deleting post:', e);
      throw e;
    }
  };

  // ── Tabs ──────────────────────────────────────────────────
  const allTabs = [
    { id: 'posts',   label: 'Posts',   icon: Grid  },
    { id: 'media',   label: 'Media',   icon: Image },
    { id: 'circles', label: 'Circles', icon: Lock  },
    { id: 'liked',   label: 'Liked',   icon: Heart },
  ];

  const tabs = allTabs.filter(({ id }) => {
    if (isOwnProfile)     return true;
    if (id === 'liked')   return false;
    if (id === 'circles') return inCircle;
    return true;
  });

  // ── Loading / not found ───────────────────────────────────
  if (loading) {
    return (
      <div className="home-page">
        <Sidebar />
        <main className="page-with-sidebar">
          <div className="profile-loading">
            <div className="profile-loading-avatar" />
            <div className="profile-loading-line wide" />
            <div className="profile-loading-line medium" />
            <div className="profile-loading-line narrow" />
          </div>
        </main>
        <MobileNav />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="home-page">
        <Sidebar />
        <main className="page-with-sidebar">
          <div className="profile-not-found">
            <div className="profile-not-found-icon"><User size={48} /></div>
            <h2>User not found</h2>
            <p>The profile @{username} doesn't exist or has been removed.</p>
            <button onClick={() => navigate('/')} className="primary-btn">Go Home</button>
          </div>
        </main>
        <MobileNav />
      </div>
    );
  }

  // All unique circles that appear across circle posts (for the filter dropdown)
  const allCircles = (() => {
    const map = new Map();
    circlePosts.forEach(p => (p.circles || []).forEach(c => map.set(c.id, c.name)));
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  })();

  const toggleCircleFilter = (id) =>
    setCircleFilter(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);

  const tabData = { posts, media: posts.filter(p => p.media?.length > 0), circles: circlePosts, liked: likedPosts };
  const emptyMessages = {
    posts:   { title: 'No posts yet',    subtitle: isOwnProfile ? 'Share something!'                              : `${profile.username} hasn't posted yet.` },
    media:   { title: 'No media yet',    subtitle: isOwnProfile ? 'Upload photos or videos to see them here.'    : `${profile.username} hasn't shared any media yet.` },
    circles: { title: 'No circle posts', subtitle: isOwnProfile ? 'Posts shared with circles will appear here.'  : `No posts in your shared circles with ${profile.username} yet.` },
    liked:   { title: 'No liked posts',  subtitle: 'Posts you like will appear here.' },
  };

  // Apply circle filter when on the circles tab
  const activePosts = (() => {
    const base = tabData[activeTab] ?? [];
    if (activeTab !== 'circles' || circleFilter.length === 0) return base;
    return base.filter(p => (p.circles || []).some(c => circleFilter.includes(c.id)));
  })();

  return (
    <div className="home-page">
      <Sidebar />
      <main className="page-with-sidebar">
        <div className="profile-container">

          <div className="profile-header-card">
            <div className="profile-avatar-wrap">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.username} className="profile-avatar-img" />
              ) : (
                <div className="profile-avatar-placeholder"><User size={48} /></div>
              )}
            </div>

            <div className="profile-info-wrap">
              <div className="profile-top-row">
                <div>
                  <h1 className="profile-fullname">{profile.first_name} {profile.last_name}</h1>
                  <p className="profile-username">@{profile.username}</p>
                </div>

                {isOwnProfile ? (
                  <button className="profile-edit-btn" onClick={() => navigate('/settings')}>
                    <Edit size={18} />
                    <span>Edit Profile</span>
                  </button>
                ) : incomingRequest === 'pending' ? (
                  <div className="profile-incoming-request">
                    <span className="profile-incoming-label">Wants to follow you</span>
                    <div className="profile-incoming-actions">
                      <button
                        className="notif-follow-btn notif-follow-btn--accept"
                        onClick={handleAcceptRequest}
                        disabled={requestLoading}
                      >
                        <Check size={13} /> Accept
                      </button>
                      <button
                        className="notif-follow-btn notif-follow-btn--decline"
                        onClick={handleDeclineRequest}
                        disabled={requestLoading}
                      >
                        <X size={13} /> Decline
                      </button>
                    </div>
                  </div>
                ) : incomingRequest === 'accepted' ? (
                  <div className="profile-incoming-request">
                    <span className="profile-incoming-label profile-incoming-label--accepted">
                      <UserCheck size={15} /> Now following you
                    </span>
                    <button
                      className={`profile-follow-btn ${followStatus ?? 'none'}`}
                      onClick={handleFollow}
                      disabled={followLoading}
                    >
                      {followStatus === 'accepted' && <><UserCheck size={18} /><span>Following</span></>}
                      {followStatus === 'pending'  && <><Clock     size={18} /><span>Requested</span></>}
                      {followStatus === null       && <><UserPlus  size={18} /><span>Follow</span></>}
                    </button>
                  </div>
                ) : incomingRequest === 'declined' ? (
                  <div className="profile-incoming-request">
                    <span className="profile-incoming-label profile-incoming-label--declined">
                      <UserX size={15} /> Request declined
                    </span>
                    <button
                      className={`profile-follow-btn ${followStatus ?? 'none'}`}
                      onClick={handleFollow}
                      disabled={followLoading}
                    >
                      {followStatus === 'accepted' && <><UserCheck size={18} /><span>Following</span></>}
                      {followStatus === 'pending'  && <><Clock     size={18} /><span>Requested</span></>}
                      {followStatus === null       && <><UserPlus  size={18} /><span>Follow</span></>}
                    </button>
                  </div>
                ) : (
                  <button
                    className={`profile-follow-btn ${followStatus ?? 'none'}`}
                    onClick={handleFollow}
                    disabled={followLoading}
                  >
                    {followStatus === 'accepted' && <><UserCheck size={18} /><span>Following</span></>}
                    {followStatus === 'pending'  && <><Clock     size={18} /><span>Requested</span></>}
                    {followStatus === null       && <><UserPlus  size={18} /><span>Follow</span></>}
                  </button>
                )}
              </div>

              {profile.bio ? (
                <p className="profile-bio">{profile.bio}</p>
              ) : isOwnProfile ? (
                <p className="profile-bio profile-bio-empty">
                  No bio yet. <button onClick={() => navigate('/settings')}>Add one →</button>
                </p>
              ) : null}

              <div className="profile-stats">
                <div className="profile-stat">
                  <span className="profile-stat-value">{profile.post_count ?? 0}</span>
                  <span className="profile-stat-label">Posts</span>
                </div>
                <div className="profile-stat-divider" />
                <div className="profile-stat">
                  <span className="profile-stat-value">{profile.follower_count ?? 0}</span>
                  <span className="profile-stat-label">Followers</span>
                </div>
                <div className="profile-stat-divider" />
                <div className="profile-stat">
                  <span className="profile-stat-value">{profile.following_count ?? 0}</span>
                  <span className="profile-stat-label">Following</span>
                </div>
              </div>
            </div>
          </div>

          {/* Private profile gate */}
          {profile.is_private && !isOwnProfile && followStatus !== 'accepted' ? (
            <div className="profile-private-gate">
              <div className="profile-private-icon"><Lock size={36} /></div>
              <h3 className="profile-private-title">This account is private</h3>
              <p className="profile-private-sub">
                {followStatus === 'pending'
                  ? 'Your follow request is pending. Once accepted you\'ll be able to see their posts.'
                  : `Follow @${profile.username} to see their photos and posts.`}
              </p>
            </div>
          ) : (

          <div className="profile-tabs-card">
            <div className="profile-tabs">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`profile-tab ${activeTab === id ? 'active' : ''}`}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Circle filter toolbar — only shown on Circles tab when there are circles */}
            {activeTab === 'circles' && allCircles.length > 0 && (
              <div className="feed-circle-toolbar" ref={filterRef}>
                <span className="feed-circle-toolbar-label">Filter by circle</span>
                <div className="feed-circle-filter-wrap">
                  <button
                    className={`feed-circle-filter-btn ${circleFilter.length > 0 ? 'active' : ''}`}
                    onClick={() => setFilterOpen(v => !v)}
                  >
                    <ChevronDown size={14} className={filterOpen ? 'rotated' : ''} />
                    <span>{circleFilter.length > 0 ? `${circleFilter.length} selected` : 'All circles'}</span>
                  </button>
                  {filterOpen && (
                    <div className="feed-circle-filter-menu">
                      <div className="feed-circle-filter-header">
                        <span>Filter by circle</span>
                        {circleFilter.length > 0 && (
                          <button className="feed-circle-filter-clear" onClick={() => setCircleFilter([])}>
                            Clear all
                          </button>
                        )}
                      </div>
                      {allCircles.map(circle => (
                        <label key={circle.id} className={`feed-circle-filter-item ${circleFilter.includes(circle.id) ? 'checked' : ''}`}>
                          <input
                            type="checkbox"
                            checked={circleFilter.includes(circle.id)}
                            onChange={() => toggleCircleFilter(circle.id)}
                          />
                          <span>{circle.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="profile-tab-content">
              {postsLoading ? (
                <PostsSkeleton />
              ) : activePosts.length === 0 ? (
                <EmptyTabState
                  icon={tabs.find(t => t.id === activeTab)?.icon}
                  title={emptyMessages[activeTab].title}
                  subtitle={emptyMessages[activeTab].subtitle}
                />
              ) : (
                <div className="profile-posts-list">
                  {activePosts.map(post => (
                    <PostCard
                      key={post.id}
                      post={post}
                      onLikeToggle={handleLikeToggle}
                      onOpenDetail={(post, focusComments) =>
                        setSelectedPost({ post, focusComments })
                      }
                      onPostDelete={handlePostDelete}
                      onPostUpdate={(updatedPost, mode) => {
                        if (mode === 'edit' || mode === 'circle') {
                          setSelectedPost({ post: updatedPost, focusComments: false, mode });
                        } else {
                          const update = list => list.map(p => p.id === updatedPost.id ? { ...p, ...updatedPost } : p);
                          setPosts(update);
                          setLikedPosts(update);
                          setCirclePosts(update);
                        }
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          )} {/* end private gate ternary */}

        </div>
      </main>

      <MobileNav />

      {selectedPost && (
        <PostDetailOverlay
          post={selectedPost.post}
          focusComments={selectedPost.focusComments}
          initialMode={selectedPost.mode || null}
          onClose={() => setSelectedPost(null)}
          onPostDelete={handlePostDelete}
          onPostUpdate={(updatedPost) => {
            const update = list => list.map(p => p.id === updatedPost.id ? { ...p, ...updatedPost } : p);
            setPosts(update);
            setLikedPosts(update);
            setCirclePosts(update);
          }}
        />
      )}
    </div>
  );
});

const EmptyTabState = ({ icon: Icon, title, subtitle }) => (
  <div className="profile-empty-state">
    <div className="profile-empty-icon">{Icon && <Icon size={40} />}</div>
    <h3>{title}</h3>
    <p>{subtitle}</p>
  </div>
);

const PostsSkeleton = () => (
  <div className="posts-skeleton">
    {[1,2,3].map(i => (
      <div key={i} className="post-skeleton">
        <div className="post-skeleton-avatar" />
        <div className="post-skeleton-body">
          <div className="post-skeleton-line short" />
          <div className="post-skeleton-line long" />
          <div className="post-skeleton-line medium" />
        </div>
      </div>
    ))}
  </div>
);

export default ProfilePage;