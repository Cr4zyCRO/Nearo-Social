// src/components/feed/SearchBar.jsx
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, User, Hash } from 'lucide-react';
import { API_BASE_URL } from '../../utils/constants';

const SearchBar = () => {
  const [query, setQuery]             = useState('');
  const [userResults, setUserResults] = useState([]);
  const [tagResults, setTagResults]   = useState([]);
  const [isLoading, setIsLoading]     = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [isFocused, setIsFocused]     = useState(false);

  const navigate   = useNavigate();
  const wrapperRef = useRef(null);

  const isHashtagSearch = query.startsWith('#');
  const cleanTag = query.replace(/^#/, '').trim();

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowResults(false);
        setIsFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced live search
  useEffect(() => {
    if (!query.trim() || (isHashtagSearch && !cleanTag)) {
      setUserResults([]);
      setTagResults([]);
      setShowResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const token = localStorage.getItem('token');

        if (isHashtagSearch) {
          // Hashtag search
          const res = await fetch(
            `${API_BASE_URL}/posts/hashtags/search?q=${encodeURIComponent(cleanTag)}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          const data = await res.json();
          setTagResults(Array.isArray(data) ? data : []);
          setUserResults([]);
        } else {
          // User search
          const res = await fetch(
            `${API_BASE_URL}/user/search?q=${encodeURIComponent(query)}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          const data = await res.json();
          setUserResults(Array.isArray(data) ? data : []);
          setTagResults([]);
        }
        setShowResults(true);
      } catch (err) {
        console.error('Search error:', err);
        setUserResults([]);
        setTagResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleClear = () => {
    setQuery('');
    setUserResults([]);
    setTagResults([]);
    setShowResults(false);
  };

  const handleSelectUser = (username) => {
    navigate(`/${username}`);
    setShowResults(false);
    setQuery('');
  };

  const handleSelectTag = (tag) => {
    navigate(`/hashtag/${encodeURIComponent(tag)}`);
    setShowResults(false);
    setQuery('');
  };

  // Submit on Enter: navigate directly for hashtag, or to first user result
  const handleKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    if (isHashtagSearch && cleanTag) {
      handleSelectTag(cleanTag);
    } else if (userResults.length > 0) {
      handleSelectUser(userResults[0].username);
    }
  };

  // Highlight matched portion of text
  const highlight = (text, q) => {
    if (!q || !text) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="search-highlight">{text.slice(idx, idx + q.length)}</mark>
        {text.slice(idx + q.length)}
      </>
    );
  };

  const hasResults = isHashtagSearch ? tagResults.length > 0 : userResults.length > 0;

  return (
    <div className={`search-bar-wrapper ${isFocused ? 'focused' : ''}`} ref={wrapperRef}>
      {/* Input Row */}
      <div className="search-bar-form">
        <div className="search-bar-icon">
          {isLoading
            ? <div className="search-spinner" />
            : isHashtagSearch
              ? <Hash size={20} />
              : <Search size={20} />
          }
        </div>

        <input
          type="text"
          className="search-bar-input"
          placeholder="Search people or #hashtags..."
          value={query}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            setIsFocused(true);
            if (hasResults) setShowResults(true);
          }}
        />

        {query && (
          <button
            type="button"
            className="search-bar-clear"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Dropdown Results */}
      {showResults && (
        <div className="search-dropdown">
          {/* Hashtag results */}
          {isHashtagSearch && (
            <>
              {/* "Search posts for #tag" shortcut at top */}
              {cleanTag && (
                <button
                  className="search-result-item search-hashtag-goto"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectTag(cleanTag)}
                >
                  <div className="search-result-avatar search-result-avatar--hash">
                    <Hash size={18} />
                  </div>
                  <div className="search-result-info">
                    <span className="search-result-name">#{cleanTag}</span>
                    <span className="search-result-username">Search posts</span>
                  </div>
                </button>
              )}

              {/* Matching hashtag suggestions */}
              {tagResults.length > 0 && (
                <ul className="search-results-list">
                  {tagResults.map((t) => (
                    <li key={t.tag}>
                      <button
                        className="search-result-item"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelectTag(t.tag)}
                      >
                        <div className="search-result-avatar search-result-avatar--hash">
                          <Hash size={18} />
                        </div>
                        <div className="search-result-info">
                          <span className="search-result-name">
                            #{highlight(t.tag, cleanTag)}
                          </span>
                          <span className="search-result-username">
                            {t.usage_count} post{t.usage_count !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {tagResults.length === 0 && !isLoading && cleanTag && (
                <div className="search-dropdown-empty">
                  No hashtags found for "<strong>#{cleanTag}</strong>"
                </div>
              )}
            </>
          )}

          {/* User results */}
          {!isHashtagSearch && (
            <>
              {userResults.length === 0 && !isLoading ? (
                <div className="search-dropdown-empty">
                  No users found for "<strong>{query}</strong>"
                </div>
              ) : (
                <ul className="search-results-list">
                  {userResults.map((user) => (
                    <li key={user.username}>
                      <button
                        className="search-result-item"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelectUser(user.username)}
                      >
                        <div className="search-result-avatar">
                          {user.avatar_url ? (
                            <img src={user.avatar_url} alt={user.username} />
                          ) : (
                            <div className="search-result-avatar-placeholder">
                              <User size={18} />
                            </div>
                          )}
                        </div>
                        <div className="search-result-info">
                          <span className="search-result-name">
                            {highlight(
                              `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.username,
                              query,
                            )}
                          </span>
                          <span className="search-result-username">
                            @{highlight(user.username, query)}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchBar;
