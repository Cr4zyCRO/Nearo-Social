// src/pages/HomePage.jsx - WITH STICKY SEARCH + SUGGESTIONS + STICKY TABS
import { observer } from 'mobx-react-lite';
import { useNavigate } from 'react-router-dom';
import authStore from '../stores/authStore';
import Sidebar from '../components/common/Sidebar';
import MobileNav from '../components/common/MobileNav';
import SearchBar from '../components/feed/SearchBar';
import FriendSuggestions from '../components/feed/FriendSuggestions';
import Feed from '../components/feed/Feed';

const HomePage = observer(() => {
  const navigate = useNavigate();

  if (!authStore.isAuthenticated) {
    return (
      <div className="home-page">
        <div className="blur-overlay">
          <div className="login-prompt-card">
            <h2>Welcome to Nearo</h2>
            <p>Join the conversation. Sign in to see what's happening.</p>
            <button onClick={() => navigate('/auth')} className="primary-btn">
              Sign In
            </button>
          </div>
        </div>
        <div className="blurred-content">
          <nav className="navbar"><h1>Nearo</h1></nav>
          <div style={{ padding: '40px' }}>
            <h2>Trending Posts</h2>
            <div style={{ marginTop: '20px' }}>
              <div style={{ background: 'white', padding: '20px', borderRadius: '12px', marginBottom: '16px' }}>
                <p>Sample post content...</p>
              </div>
              <div style={{ background: 'white', padding: '20px', borderRadius: '12px', marginBottom: '16px' }}>
                <p>Sample post content...</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="home-page">
      <Sidebar />

      <main className="page-with-sidebar">
        {/* ── Sticky Search Bar ── */}
        <div className="feed-sticky-top">
          <SearchBar />
        </div>

        {/* ── Scrollable Content ── */}
        <div className="feed-container">
          {/* Friend Suggestions Carousel */}
          <FriendSuggestions />

          {/* Feed with Sticky Tabs */}
          <Feed />
        </div>
      </main>

      <MobileNav />
    </div>
  );
});

export default HomePage;