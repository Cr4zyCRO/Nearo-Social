// src/pages/HashtagPage.jsx
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Hash } from 'lucide-react';
import Sidebar from '../components/common/Sidebar';
import MobileNav from '../components/common/MobileNav';
import PostCard from '../components/feed/PostCard';
import PostDetailOverlay from '../components/post/PostDetailOverlay';
import { API_BASE_URL } from '../utils/constants';

const HashtagPage = () => {
  const { tag } = useParams();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState(null);
  const [focusComments, setFocusComments] = useState(false);

  useEffect(() => {
    const fetchPosts = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/posts/hashtags/${encodeURIComponent(tag)}/posts`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setPosts(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchPosts();
  }, [tag]);

  const handleOpenDetail = (post, focus = false) => {
    setSelectedPost(post);
    setFocusComments(focus);
  };

  const handlePostDelete = (postId) => {
    setPosts(prev => prev.filter(p => p.id !== postId));
    setSelectedPost(null);
  };

  return (
    <div className="page">
      <Sidebar />
      <main className="page-with-sidebar">
        <div className="hashtag-page">
          <div className="hashtag-page-header">
            <div className="hashtag-page-icon">
              <Hash size={28} />
            </div>
            <div>
              <h1 className="hashtag-page-title">#{tag}</h1>
              {!loading && (
                <p className="hashtag-page-count">{posts.length} post{posts.length !== 1 ? 's' : ''}</p>
              )}
            </div>
          </div>

          <div className="hashtag-posts">
            {loading ? (
              <div className="hashtag-loading">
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
            ) : posts.length === 0 ? (
              <div className="empty-feed">
                <div className="empty-feed-icon">#</div>
                <h3>No posts yet</h3>
                <p>No public posts found for #{tag}</p>
              </div>
            ) : (
              posts.map(post => (
                <PostCard
                  key={post.id}
                  post={post}
                  onOpenDetail={handleOpenDetail}
                />
              ))
            )}
          </div>
        </div>
      </main>

      {selectedPost && (
        <PostDetailOverlay
          post={selectedPost}
          focusComments={focusComments}
          onClose={() => setSelectedPost(null)}
          onPostDelete={handlePostDelete}
        />
      )}

      <MobileNav />
    </div>
  );
};

export default HashtagPage;
