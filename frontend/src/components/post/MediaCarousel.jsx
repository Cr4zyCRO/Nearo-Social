// src/components/post/MediaCarousel.jsx
import { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// variant: 'feed' (card view, capped height) | 'detail' (overlay, full)
const MediaCarousel = ({ media, onMediaClick, variant = 'feed' }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [translateX, setTranslateX] = useState(0);
  
  const containerRef = useRef(null);

  if (!media || media.length === 0) return null;

  const handlePrev = (e) => {
    e?.stopPropagation();
    setCurrentIndex(prev => Math.max(prev - 1, 0));
  };

  const handleNext = (e) => {
    e?.stopPropagation();
    setCurrentIndex(prev => Math.min(prev + 1, media.length - 1));
  };

  // Touch/mouse drag handlers
  const handleDragStart = (e) => {
    setIsDragging(true);
    const x = e.type.includes('mouse') ? e.pageX : e.touches[0].pageX;
    setStartX(x);
  };

  const handleDragMove = (e) => {
    if (!isDragging) return;
    const x = e.type.includes('mouse') ? e.pageX : e.touches[0].pageX;
    setTranslateX(x - startX);
  };

  const handleDragEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    
    // Swipe threshold: 50px
    if (translateX < -50 && currentIndex < media.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else if (translateX > 50 && currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
    setTranslateX(0);
  };

  const handleMediaClick = (e) => {
    // Only trigger if not dragging
    if (Math.abs(translateX) < 5) {
      onMediaClick?.(currentIndex);
    }
  };

  return (
    <div className={`media-carousel media-carousel--${variant}`} onClick={(e) => e.stopPropagation()}>
      {/* Media container */}
      <div
        ref={containerRef}
        className="media-carousel-track"
        onMouseDown={handleDragStart}
        onMouseMove={handleDragMove}
        onMouseUp={handleDragEnd}
        onMouseLeave={handleDragEnd}
        onTouchStart={handleDragStart}
        onTouchMove={handleDragMove}
        onTouchEnd={handleDragEnd}
        style={{
          transform: `translateX(calc(-${currentIndex * 100}% + ${translateX}px))`,
          transition: isDragging ? 'none' : 'transform 0.3s ease',
          cursor: isDragging ? 'grabbing' : 'grab'
        }}
      >
        {media.map((item, idx) => (
          <div
            key={item.id}
            className="media-carousel-item"
            onClick={handleMediaClick}
          >
            {item.media_type === 'image' ? (
              <img
                src={item.media_url}
                alt=""
                draggable={false}
                loading={idx === 0 ? 'eager' : 'lazy'}
              />
            ) : (
              <video
                src={item.media_url}
                controls
                preload="metadata"
                onClick={(e) => e.stopPropagation()}
              />
            )}
          </div>
        ))}
      </div>

      {/* Navigation arrows (desktop) */}
      {media.length > 1 && (
        <>
          {currentIndex > 0 && (
            <button
              className="media-carousel-nav media-carousel-nav-left"
              onClick={handlePrev}
              aria-label="Previous"
            >
              <ChevronLeft size={20} />
            </button>
          )}
          {currentIndex < media.length - 1 && (
            <button
              className="media-carousel-nav media-carousel-nav-right"
              onClick={handleNext}
              aria-label="Next"
            >
              <ChevronRight size={20} />
            </button>
          )}
        </>
      )}

      {/* Counter & dots */}
      {media.length > 1 && (
        <div className="media-carousel-footer">
          {/* Counter */}
          <div className="media-carousel-counter">
            {currentIndex + 1} / {media.length}
          </div>
          
          {/* Dots */}
          <div className="media-carousel-dots">
            {media.map((_, idx) => (
              <button
                key={idx}
                className={`media-carousel-dot ${idx === currentIndex ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex(idx);
                }}
                aria-label={`Go to media ${idx + 1}`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaCarousel;