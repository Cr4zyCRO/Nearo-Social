// src/pages/CreatePage.jsx
import { useState, useRef, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { useNavigate } from 'react-router-dom';
import {
  Image, Video, X, Globe, Users, Lock,
  ChevronDown, Plus, Hash, Send, User
} from 'lucide-react';
import Sidebar from '../components/common/Sidebar';
import MobileNav from '../components/common/MobileNav';
import authStore from '../stores/authStore';
import { API_BASE_URL } from '../utils/constants';

// ─── Parse text into plain + hashtag parts for the overlay ─
function parseContentParts(text) {
  const parts = [];
  let last = 0;
  const re = /#(\w+)/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push({ type: 'text', value: text.slice(last, match.index) });
    parts.push({ type: 'tag', value: match[0] });
    last = re.lastIndex;
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) });
  return parts;
}

const VISIBILITY_OPTIONS = [
  { value: 'regular', label: 'Regular', icon: Users,  desc: 'Ordinary post' },
  { value: 'circles',   label: 'Circles',   icon: Lock,   desc: 'Selected circles' },
];

const MAX_CHARS = 500;

// ──────────────────────────────────────────────────────────
const CreatePage = observer(() => {
  const navigate = useNavigate();
  const user     = authStore.user;

  // Form
  const [content,         setContent]         = useState('');
  const [mediaFiles,      setMediaFiles]       = useState([]);
  const [visibility,      setVisibility]       = useState('regular');
  const [selectedCircles, setSelectedCircles]  = useState([]);
  const [isSubmitting,    setIsSubmitting]     = useState(false);
  const [error,           setError]            = useState('');
  const [success,         setSuccess]          = useState(false);

  // Circles
  const [circles,        setCircles]        = useState([]);
  const [circlesLoading, setCirclesLoading] = useState(false);
  const [showVisMenu,    setShowVisMenu]    = useState(false);
  const [newCircleName,  setNewCircleName]  = useState('');
  const [creatingCircle, setCreatingCircle] = useState(false);

  // Hashtag suggestions
  const [hashSuggestions,     setHashSuggestions]     = useState([]);
  const [showHashSuggestions, setShowHashSuggestions] = useState(false);

  const textareaRef  = useRef(null);
  const fileInputRef = useRef(null);
  const visMenuRef   = useRef(null);
  const debounceRef  = useRef(null);

  // Fetch user's circles
  useEffect(() => {
    const fetchCircles = async () => {
      setCirclesLoading(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/circles/posts`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) setCircles(await res.json());
      } catch (e) { console.error(e); }
      finally { setCirclesLoading(false); }
    };
    fetchCircles();
  }, []);

  // Close visibility menu on outside click
  useEffect(() => {
    const handler = (e) => {
      if (visMenuRef.current && !visMenuRef.current.contains(e.target))
        setShowVisMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Hashtag detection ─────────────────────────────────────
  const handleContentChange = (e) => {
    const val    = e.target.value;
    const cursor = e.target.selectionStart;
    setContent(val);

    const textBefore = val.slice(0, cursor);
    const match      = textBefore.match(/#(\w*)$/);

    if (match && match[1].length >= 1) {
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => fetchHashtags(match[1]), 250);
    } else {
      setShowHashSuggestions(false);
      setHashSuggestions([]);
    }
  };

  const fetchHashtags = async (q) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/posts/hashtags/search?q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setHashSuggestions(Array.isArray(data) ? data.slice(0, 6) : []);
        setShowHashSuggestions(true);
      }
    } catch (e) { console.error(e); }
  };

  const insertHashtag = (tag) => {
    const el     = textareaRef.current;
    const cursor = el.selectionStart;
    const before = content.slice(0, cursor).replace(/#(\w*)$/, `#${tag} `);
    const after  = content.slice(cursor);
    const next   = before + after;
    setContent(next);
    setShowHashSuggestions(false);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(before.length, before.length);
    }, 0);
  };

  // ── Media ──────────────────────────────────────────────────
  const handleFileChange = (e) => {
    const files    = Array.from(e.target.files);
    const canAdd   = 4 - mediaFiles.length;
    const newFiles = files.slice(0, canAdd).map(file => ({
      file,
      preview: URL.createObjectURL(file),
      type: file.type.startsWith('video') ? 'video' : 'image',
    }));
    setMediaFiles(prev => [...prev, ...newFiles]);
    e.target.value = '';
  };

  const removeMedia = (idx) => {
    setMediaFiles(prev => {
      URL.revokeObjectURL(prev[idx].preview);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const openFilePicker = (accept) => {
    fileInputRef.current.accept = accept;
    fileInputRef.current.click();
  };

  // ── Circles ───────────────────────────────────────────────
  const toggleCircle = (id) =>
    setSelectedCircles(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );

  const handleCreateCircle = async () => {
    if (!newCircleName.trim()) return;
    setCreatingCircle(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/circles`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: newCircleName.trim() }),
      });
      if (res.ok) {
        const created = await res.json();
        setCircles(prev => [...prev, created]);
        setSelectedCircles(prev => [...prev, created.id]);
        setNewCircleName('');
      }
    } catch (e) { console.error(e); }
    finally { setCreatingCircle(false); }
  };

  // ── Submit ────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!content.trim() && mediaFiles.length === 0) {
      setError("Post can't be empty.");
      return;
    }
    if (visibility === 'circles' && selectedCircles.length === 0) {
      setError('Please select at least one circle.');
      return;
    }
    if (content.length > MAX_CHARS) {
      setError(`Post exceeds ${MAX_CHARS} characters.`);
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      const token    = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('content', content.trim());
      formData.append('visibility', visibility);
      if (visibility === 'circles') {
        formData.append('circleIds', JSON.stringify(selectedCircles));
      }
      mediaFiles.forEach(m => formData.append('files', m.file));

      const res = await fetch(`${API_BASE_URL}/posts`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to create post');
      }

      setSuccess(true);
      setTimeout(() => navigate('/'), 1500);
    } catch (e) {
      setError(e.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentVis = VISIBILITY_OPTIONS.find(v => v.value === visibility);
  const charLeft   = MAX_CHARS - content.length;
  const parts      = parseContentParts(content);
  const canSubmit  = !isSubmitting && charLeft >= 0 && (content.trim() || mediaFiles.length > 0);

  // ── Success screen ────────────────────────────────────────
  if (success) {
    return (
      <div className="page">
        <Sidebar />
        <main className="page-with-sidebar">
          <div className="create-success">
            <div className="create-success-icon">🎉</div>
            <h2>Post Published!</h2>
            <p>Taking you back to your feed...</p>
          </div>
        </main>
        <MobileNav />
      </div>
    );
  }

  return (
    <div className="page">
      <Sidebar />

      <main className="page-with-sidebar">
        <div className="create-container">
          <div className="create-card">

            {/* ── Author header ── */}
            <div className="create-author">
              <div className="create-author-avatar">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt={user.username} />
                ) : (
                  <div className="create-author-avatar-placeholder">
                    <User size={22} />
                  </div>
                )}
              </div>
              <div>
                <p className="create-author-name">
                  {user?.first_name} {user?.last_name}
                </p>
                <p className="create-author-username">@{user?.username}</p>
              </div>
            </div>

            {/* ── Text area with hashtag overlay ── */}
            <div className="create-textarea-container">
              {/* Overlay renders styled hashtags on top */}
              <div className="create-overlay" aria-hidden>
                {parts.map((p, i) =>
                  p.type === 'tag'
                    ? <mark key={i} className="create-tag-mark">{p.value}</mark>
                    : <span key={i}>{p.value}</span>
                )}
                {/* Keep trailing newline in sync */}
                {content.endsWith('\n') ? '\u00a0' : ''}
              </div>

              <textarea
                ref={textareaRef}
                className="create-textarea"
                placeholder="What's on your mind? Use #hashtags..."
                value={content}
                onChange={handleContentChange}
                onKeyDown={e => {
                  if (e.key === 'Escape') setShowHashSuggestions(false);
                }}
                rows={6}
                spellCheck
              />

              {/* Hashtag autocomplete dropdown */}
              {showHashSuggestions && hashSuggestions.length > 0 && (
                <div className="hashtag-dropdown">
                  {hashSuggestions.map(tag => (
                    <button
                      key={tag.id ?? tag.tag}
                      className="hashtag-dropdown-item"
                      onMouseDown={e => { e.preventDefault(); insertHashtag(tag.tag); }}
                    >
                      <Hash size={13} />
                      <span className="hashtag-dropdown-tag">{tag.tag}</span>
                      {tag.usage_count > 0 && (
                        <span className="hashtag-dropdown-count">
                          {tag.usage_count >= 1000
                            ? `${(tag.usage_count / 1000).toFixed(1)}k`
                            : tag.usage_count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Char counter */}
            <div className="create-char-row">
              <span className={
                `create-char-count ${charLeft < 50 ? 'warning' : ''} ${charLeft < 0 ? 'over' : ''}`
              }>
                {charLeft}
              </span>
            </div>

            {/* ── Media previews ── */}
            {mediaFiles.length > 0 && (
              <div className={`create-media-preview create-media-${Math.min(mediaFiles.length, 4)}`}>
                {mediaFiles.map((m, i) => (
                  <div key={i} className="create-media-thumb">
                    {m.type === 'image'
                      ? <img src={m.preview} alt="" />
                      : <video src={m.preview} />
                    }
                    <button
                      className="create-media-remove"
                      onClick={() => removeMedia(i)}
                      title="Remove"
                    >
                      <X size={14} />
                    </button>
                    <span className="create-media-type-badge">
                      {m.type === 'video' ? '▶' : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* ── Toolbar ── */}
            <div className="create-toolbar">
              {/* Left: media buttons */}
              <div className="create-toolbar-left">
                <button
                  className="create-tool-btn"
                  title="Add photo"
                  disabled={mediaFiles.length >= 4}
                  onClick={() => openFilePicker('image/*')}
                >
                  <Image size={20} />
                </button>
                <button
                  className="create-tool-btn"
                  title="Add video"
                  disabled={mediaFiles.length >= 4}
                  onClick={() => openFilePicker('video/*')}
                >
                  <Video size={20} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
                {mediaFiles.length > 0 && (
                  <span className="create-media-badge">{mediaFiles.length}/4</span>
                )}
              </div>

              {/* Right: visibility + post button */}
              <div className="create-toolbar-right">
                {/* Visibility picker */}
                <div className="create-vis-wrap" ref={visMenuRef}>
                  <button
                    className="create-vis-btn"
                    onClick={() => setShowVisMenu(v => !v)}
                  >
                    <currentVis.icon size={15} />
                    <span>{currentVis.label}</span>
                    <ChevronDown size={13} style={{
                      transform: showVisMenu ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s'
                    }} />
                  </button>

                  {showVisMenu && (
                    <div className="create-vis-menu">
                      {/* Visibility options */}
                      <div className="create-vis-options">
                        {VISIBILITY_OPTIONS.map(opt => (
                          <button
                            key={opt.value}
                            className={`create-vis-option ${visibility === opt.value ? 'active' : ''}`}
                            onClick={() => {
                              setVisibility(opt.value);
                              if (opt.value !== 'circles') setShowVisMenu(false);
                            }}
                          >
                            <opt.icon size={15} />
                            <div className="create-vis-option-text">
                              <span className="create-vis-option-label">{opt.label}</span>
                              <span className="create-vis-option-desc">{opt.desc}</span>
                            </div>
                            {visibility === opt.value && (
                              <span className="create-vis-check">✓</span>
                            )}
                          </button>
                        ))}
                      </div>

                      {/* Circles sub-panel (only when circles selected) */}
                      {visibility === 'circles' && (
                        <div className="create-circles-panel">
                          <p className="create-circles-title">
                            <Lock size={13} /> Post to circles
                          </p>

                          {circlesLoading ? (
                            <p className="create-circles-loading">Loading circles...</p>
                          ) : circles.length === 0 ? (
                            <p className="create-circles-empty">No circles yet — create one below!</p>
                          ) : (
                            <div className="create-circles-list">
                              {circles.map(c => (
                                <label key={c.id} className="create-circle-item">
                                  <input
                                    type="checkbox"
                                    checked={selectedCircles.includes(c.id)}
                                    onChange={() => toggleCircle(c.id)}
                                  />
                                  <span className="create-circle-name">{c.name}</span>
                                  {c.member_count !== undefined && (
                                    <span className="create-circle-count">
                                      {c.member_count} {c.member_count === 1 ? 'member' : 'members'}
                                    </span>
                                  )}
                                </label>
                              ))}
                            </div>
                          )}

                          {/* Inline create circle */}
                          <div className="create-circle-new">
                            <Plus size={14} />
                            <input
                              type="text"
                              placeholder="New circle name..."
                              value={newCircleName}
                              onChange={e => setNewCircleName(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && handleCreateCircle()}
                              className="create-circle-new-input"
                            />
                            <button
                              className="create-circle-new-btn"
                              onClick={handleCreateCircle}
                              disabled={!newCircleName.trim() || creatingCircle}
                            >
                              {creatingCircle ? '...' : 'Add'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Submit */}
                <button
                  className="create-submit-btn"
                  onClick={handleSubmit}
                  disabled={!canSubmit}
                >
                  {isSubmitting ? (
                    <span className="create-submit-spinner" />
                  ) : (
                    <>
                      <Send size={15} />
                      <span>Post</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div className="create-error">
                <X size={14} /> {error}
              </div>
            )}

          </div>
        </div>
      </main>

      <MobileNav />
    </div>
  );
});

export default CreatePage;