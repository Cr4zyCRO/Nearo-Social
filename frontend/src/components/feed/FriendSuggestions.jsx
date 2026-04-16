// src/components/feed/FriendSuggestions.jsx - WITH SLIDING ANIMATION
import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, User, X } from 'lucide-react';
import { API_BASE_URL } from '../../utils/constants';

const FriendSuggestions = () => {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const dragDistanceRef = useRef(0);
  const carouselRef = useRef(null);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const cardWidth = 220; // Width of each card + gap
  const visibleCards = 4;
  const maxIndex = Math.max(0, suggestions.length - visibleCards);

  useEffect(() => {
    const fetchSuggestions = async () => {
      try {
        const token = localStorage.getItem('token'); // Or however you store your JWT
        const response = await fetch(`${API_BASE_URL}/user/suggestions`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();
        setSuggestions(data);
      } catch (err) {
        console.error("Failed to load suggestions", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSuggestions();
  }, []);

  const handleNext = () => {
    setCurrentIndex(prev => Math.min(prev + 1, maxIndex));
  };

  const handlePrev = () => {
    setCurrentIndex(prev => Math.max(prev - 1, 0));
  };

  const handleFollow = async (userId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/user/${userId}/follow`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        // Remove the user from suggestions immediately after following
        setSuggestions(prev => prev.filter(p => p.id !== userId));
      }
    } catch (err) {
      console.error("Follow failed", err);
    }
  };

  

  const handleDismiss = () => {
    setDismissed(true);
  };

  // Mouse drag handlers
  const handleMouseDown = (e) => {
    setIsDragging(true);
    dragDistanceRef.current = 0;
    setStartX(e.pageX - carouselRef.current.offsetLeft);
    setScrollLeft(currentIndex * cardWidth);
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    e.preventDefault();
    const x = e.pageX - carouselRef.current.offsetLeft;
    const walk = (x - startX) * 2;
    dragDistanceRef.current = Math.abs(x - startX);
    const newScroll = scrollLeft - walk;
    const newIndex = Math.round(newScroll / cardWidth);
    const clampedIndex = Math.max(0, Math.min(maxIndex, newIndex));
    setCurrentIndex(clampedIndex);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
  };

  // Touch handlers for mobile
  const handleTouchStart = (e) => {
    setIsDragging(true);
    dragDistanceRef.current = 0;
    setStartX(e.touches[0].pageX);
    setScrollLeft(currentIndex * cardWidth);
  };

  const handleTouchMove = (e) => {
    if (!isDragging) return;
    const x = e.touches[0].pageX;
    dragDistanceRef.current = Math.abs(x - startX);
    const walk = (x - startX) * 2;
    const newScroll = scrollLeft - walk;
    const newIndex = Math.round(newScroll / cardWidth);
    const clampedIndex = Math.max(0, Math.min(maxIndex, newIndex));
    setCurrentIndex(clampedIndex);
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  const handleCardClick = (username) => {
    // Only navigate if this was a click, not a drag
    if (dragDistanceRef.current < 8) {
      navigate(`/${username}`);
    }
  };

  if (dismissed || loading || suggestions.length === 0) return null;

  return (
    <div className="friend-suggestions">
      <div className="friend-suggestions-header">
        <div>
          <h3 className="friend-suggestions-title">People you might know</h3>
          <p className="friend-suggestions-subtitle">Connect with people based on mutual friends</p>
        </div>
        <button onClick={handleDismiss} className="friend-suggestions-close" title="Dismiss">
          <X size={20} />
        </button>
      </div>

      <div className="friend-suggestions-carousel-wrapper">
        {/* Previous Button */}
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="carousel-nav carousel-nav-left"
          aria-label="Previous suggestions"
        >
          <ChevronLeft size={24} />
        </button>

        {/* Carousel Container */}
        <div 
          className="carousel-viewport"
          ref={carouselRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div 
            className="carousel-track"
            style={{
              transform: `translateX(-${currentIndex * cardWidth}px)`,
              transition: isDragging ? 'none' : 'transform 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
              cursor: isDragging ? 'grabbing' : 'grab'
            }}
          >
            {suggestions.map((person) => (
            <div key={person.id} className="suggestion-card" onClick={() => handleCardClick(person.username)} style={{ cursor: 'pointer' }}>
                <div className="suggestion-avatar">
                {/* 1. Changed person.avatar to person.avatar_url */}
                {person.avatar_url ? (
                    <img src={person.avatar_url} alt={person.username} />
                ) : (
                    <div className="suggestion-avatar-placeholder">
                    <User size={32} />
                    </div>
                )}
                </div>
                <div className="suggestion-info">
                    {/* 2. Combined first_name and last_name since 'name' doesn't exist in your DB */}
                    <h4 className="suggestion-name">
                        {person.first_name} {person.last_name}
                    </h4>
                    <p className="suggestion-username">@{person.username}</p>
                    
                    {/* 3. Keep mutualFriends if your SQL provides it, otherwise this may be empty */}
                    {person.mutualFriends > 0 && (
                        <p className="suggestion-mutual">
                        {person.mutualFriends} mutual friends
                        </p>
                    )}
                    </div>
                <button
                  onClick={(e) => { e.stopPropagation(); handleFollow(person.id); }}
                  className="suggestion-follow-btn"
                >
                  Follow
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Next Button */}
        <button
          onClick={handleNext}
          disabled={currentIndex === maxIndex}
          className="carousel-nav carousel-nav-right"
          aria-label="Next suggestions"
        >
          <ChevronRight size={24} />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="carousel-progress">
        <div 
          className="carousel-progress-bar"
          style={{
            width: `${((currentIndex + visibleCards) / suggestions.length) * 100}%`,
            transition: isDragging ? 'none' : 'width 0.5s ease'
          }}
        />
      </div>
    </div>
  );
};

export default FriendSuggestions;