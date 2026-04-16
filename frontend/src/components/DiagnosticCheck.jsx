// DIAGNOSTIC TOOL - Add this temporarily to check your setup
// Place this in src/components/DiagnosticCheck.jsx
// Then import and render it in your ProfilePage to see what's wrong

import { useState, useEffect } from 'react';

const DiagnosticCheck = () => {
  const [checks, setChecks] = useState({});

  useEffect(() => {
    const results = {};

    // Check 1: MediaCarousel component
    try {
      require('../post/MediaCarousel');
      results.mediaCarousel = '✅ Found';
    } catch {
      results.mediaCarousel = '❌ Missing at components/post/MediaCarousel.jsx';
    }

    // Check 2: PostDetailOverlay component
    try {
      require('../post/PostDetailOverlay');
      results.postDetailOverlay = '✅ Found';
    } catch {
      results.postDetailOverlay = '❌ Missing at components/post/PostDetailOverlay.jsx';
    }

    // Check 3: CommentSection component
    try {
      require('../post/CommentSection');
      results.commentSection = '✅ Found';
    } catch {
      results.commentSection = '❌ Missing at components/post/CommentSection.jsx';
    }

    // Check 4: PostActionsMenu component
    try {
      require('../post/PostActionsMenu');
      results.postActionsMenu = '✅ Found';
    } catch {
      results.postActionsMenu = '❌ Missing at components/post/PostActionsMenu.jsx';
    }

    // Check 5: PostCard has the right props
    try {
      const PostCard = require('../feed/PostCard').default;
      const propsCheck = PostCard.toString().includes('onOpenDetail');
      results.postCardProps = propsCheck 
        ? '✅ PostCard has onOpenDetail prop' 
        : '❌ PostCard missing onOpenDetail - using old version!';
    } catch {
      results.postCardProps = '❌ PostCard import failed';
    }

    // Check 6: PostCard uses MediaCarousel
    try {
      const PostCard = require('../feed/PostCard').default;
      const usesCarousel = PostCard.toString().includes('MediaCarousel');
      results.postCardCarousel = usesCarousel
        ? '✅ PostCard uses MediaCarousel'
        : '❌ PostCard still using grid layout - REPLACE IT!';
    } catch {
      results.postCardCarousel = '❌ Could not check';
    }

    setChecks(results);
  }, []);

  return (
    <div style={{
      position: 'fixed',
      top: '20px',
      right: '20px',
      background: 'white',
      border: '2px solid #333',
      borderRadius: '8px',
      padding: '20px',
      maxWidth: '400px',
      zIndex: 9999,
      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
      fontFamily: 'monospace',
      fontSize: '13px'
    }}>
      <h3 style={{ marginTop: 0, marginBottom: '16px', fontSize: '16px' }}>
        🔍 Diagnostic Check
      </h3>
      
      {Object.entries(checks).map(([key, value]) => (
        <div key={key} style={{ marginBottom: '8px' }}>
          <strong>{key}:</strong><br />
          <span style={{ color: value.startsWith('✅') ? 'green' : 'red' }}>
            {value}
          </span>
        </div>
      ))}

      <div style={{ 
        marginTop: '16px', 
        paddingTop: '16px', 
        borderTop: '1px solid #ccc',
        fontSize: '12px',
        color: '#666'
      }}>
        If you see ❌, that file is missing or wrong.<br />
        Remove this component after fixing issues.
      </div>
    </div>
  );
};

export default DiagnosticCheck;

// HOW TO USE:
// 1. Save this as src/components/DiagnosticCheck.jsx
// 2. In ProfilePage.jsx, add:
//    import DiagnosticCheck from '../components/DiagnosticCheck';
// 3. In the return, add: <DiagnosticCheck />
// 4. Refresh browser and look at top-right corner
// 5. Fix any ❌ issues
// 6. Remove this component when done