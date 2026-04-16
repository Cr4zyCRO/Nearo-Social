// src/components/feed/Feed.jsx
import { Globe, Users, ChevronDown, X } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import PostCard from './PostCard';
import PostDetailOverlay from '../post/PostDetailOverlay';
import { API_BASE_URL } from '../../utils/constants';

const Feed = () => {
  const [activeTab, setActiveTab] = useState('all');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState(null);

  // Circle filter state
  const [circleFilter, setCircleFilter] = useState([]); // [] = all circles, [id, ...] = specific ones
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef(null);

  useEffect(() => { fetchFeed(); }, []);

  useEffect(() => {
    if (!filterOpen) return;
    const handler = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [filterOpen]);

  const fetchFeed = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/posts/feed`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPosts(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Failed to fetch feed', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLikeToggle = (postId, nowLiked) => {
    setPosts(prev => prev.map(p =>
      p.id === postId ? { ...p, liked_by_me: nowLiked } : p
    ));
  };

  const handlePostDelete = async (postId) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE_URL}/posts/${postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setPosts(prev => prev.filter(p => p.id !== postId));
      setSelectedPost(null);
    } catch (e) {
      console.error('Error deleting post:', e);
      throw e;
    }
  };

  // All unique circles that appear in circles-posts
  const allCircles = (() => {
    const map = new Map();
    posts.forEach(p => (p.circles || []).forEach(c => map.set(c.id, c.name)));
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  })();

  const toggleCircleFilter = (id) => {
    setCircleFilter(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const displayedPosts = (() => {
    if (activeTab === 'all') return posts;
    // Circles tab: only visibility==='circles' posts
    const circlePosts = posts.filter(p => p.visibility === 'circles');
    if (circleFilter.length === 0) return circlePosts;
    return circlePosts.filter(p =>
      (p.circles || []).some(c => circleFilter.includes(c.id))
    );
  })();

  const activeFilterCount = activeTab === 'circles' ? circleFilter.length : 0;

  return (
    <div className="feed-component">
      {/* Sticky Tab Bar */}
      <div className="feed-tabs-sticky">
        <button
          onClick={() => setActiveTab('all')}
          className={`feed-tab ${activeTab === 'all' ? 'active' : ''}`}
        >
          <Globe size={18} />
          <span>All</span>
        </button>
        <button
          onClick={() => setActiveTab('circles')}
          className={`feed-tab ${activeTab === 'circles' ? 'active' : ''}`}
        >
          <Users size={18} />
          <span>Circles</span>
        </button>
      </div>

      {/* Circle filter toolbar — below tabs, only on circles tab */}
      {activeTab === 'circles' && allCircles.length > 0 && (
        <div className="feed-circle-toolbar" ref={filterRef}>
          <span className="feed-circle-toolbar-label">Filter by circle</span>
          <div className="feed-circle-filter-wrap">
            <button
              className={`feed-circle-filter-btn ${activeFilterCount > 0 ? 'active' : ''}`}
              onClick={() => setFilterOpen(v => !v)}
            >
              <ChevronDown size={14} className={filterOpen ? 'rotated' : ''} />
              <span>{activeFilterCount > 0 ? `${activeFilterCount} selected` : 'All circles'}</span>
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

      {/* Feed Content */}
      <div className="feed-content">
        {loading ? (
          <div className="feed-loading">
            <FeedSkeleton />
          </div>
        ) : displayedPosts.length === 0 ? (
          <div className="empty-feed">
            <div className="empty-feed-icon">{activeTab === 'all' ? '📱' : '⭕'}</div>
            <h3>
              {activeTab === 'all'
                ? 'Your feed is empty'
                : circleFilter.length > 0
                  ? 'No posts match this filter'
                  : 'No circles posts yet'}
            </h3>
            <p>
              {activeTab === 'all'
                ? 'Start following people or create your first post!'
                : circleFilter.length > 0
                  ? 'Try removing some filters.'
                  : 'Posts shared to circles will appear here.'}
            </p>
            {activeTab === 'circles' && circleFilter.length > 0 && (
              <button className="feed-clear-filter-btn" onClick={() => setCircleFilter([])}>
                <X size={14} /> Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="posts-feed">
            {displayedPosts.map(post => (
              <PostCard
                key={post.id}
                post={post}
                onLikeToggle={handleLikeToggle}
                onOpenDetail={(p, focusComments) => setSelectedPost({ post: p, focusComments })}
                onPostDelete={handlePostDelete}
                onPostUpdate={(updatedPost, mode) => {
                  if (mode === 'edit' || mode === 'circle') {
                    setSelectedPost({ post: updatedPost, focusComments: false, mode });
                  } else {
                    setPosts(prev => prev.map(p =>
                      p.id === updatedPost.id ? { ...p, ...updatedPost } : p
                    ));
                  }
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Post Detail Overlay */}
      {selectedPost && (
        <PostDetailOverlay
          post={selectedPost.post}
          focusComments={selectedPost.focusComments}
          initialMode={selectedPost.mode || null}
          onClose={() => setSelectedPost(null)}
          onPostDelete={handlePostDelete}
          onPostUpdate={(updatedPost) => {
            setPosts(prev => prev.map(p =>
              p.id === updatedPost.id ? { ...p, ...updatedPost } : p
            ));
          }}
        />
      )}
    </div>
  );
};

const FeedSkeleton = () => (
  <div className="feed-skeleton">
    {[1, 2, 3].map(i => (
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

export default Feed;
