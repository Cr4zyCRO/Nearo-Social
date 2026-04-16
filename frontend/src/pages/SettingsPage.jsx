import { useState, useRef, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { useNavigate } from 'react-router-dom';
import { Camera, ArrowLeft, User, Save, Lock, Globe, Shield } from 'lucide-react';
import Sidebar from '../components/common/Sidebar';
import MobileNav from '../components/common/MobileNav';
import authStore from '../stores/authStore';
import api from '../utils/api';

const SettingsPage = observer(() => {
  const navigate = useNavigate();
  const fileRef  = useRef(null);
  const user     = authStore.user;

  const [form, setForm] = useState({
    first_name: '',
    last_name:  '',
    username:   '',
    bio:        '',
    is_private: false,
  });

  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarFile,    setAvatarFile]    = useState(null);
  const [saving,        setSaving]        = useState(false);
  const [error,         setError]         = useState(null);
  const [success,       setSuccess]       = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Fetch full profile on mount to get all fields including is_private
  useEffect(() => {
    if (!user?.username) return;
    api.get(`/user/profile/${user.username}`)
      .then(({ data: p }) => {
        setForm({
          first_name: p.first_name ?? '',
          last_name:  p.last_name  ?? '',
          username:   p.username   ?? '',
          bio:        p.bio        ?? '',
          is_private: Boolean(p.is_private),
        });
        setAvatarPreview(p.avatar_url ?? null);
        setProfileLoaded(true);
      })
      .catch(() => {
        // Fall back to authStore data
        setForm({
          first_name: user.first_name ?? '',
          last_name:  user.last_name  ?? '',
          username:   user.username   ?? '',
          bio:        user.bio        ?? '',
          is_private: Boolean(user.is_private),
        });
        setAvatarPreview(user.avatar_url ?? null);
        setProfileLoaded(true);
      });
  }, [user?.username]);

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setSuccess(false);
    setError(null);
  };

  const handlePrivacyToggle = () => {
    setForm(prev => ({ ...prev, is_private: !prev.is_private }));
    setSuccess(false);
    setError(null);
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      // 1. Upload avatar if changed
      if (avatarFile) {
        const formData = new FormData();
        formData.append('avatar', avatarFile);
        const avatarRes = await api.post('/user/avatar', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        authStore.user = { ...authStore.user, avatar_url: avatarRes.data.avatar_url };
        localStorage.setItem('user', JSON.stringify(authStore.user));
      }

      // 2. Update profile fields
      await api.patch('/user/profile', form);

      // 3. Sync authStore so sidebar/navbar reflects changes immediately
      authStore.user = { ...authStore.user, ...form };
      localStorage.setItem('user', JSON.stringify(authStore.user));

      setSuccess(true);

      // If username changed, redirect to new profile URL after a moment
      if (form.username !== user.username) {
        setTimeout(() => navigate(`/${form.username}`), 1000);
      }
    } catch (err) {
      setError(err.response?.data?.error ?? 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  if (!profileLoaded) {
    return (
      <div className="page">
        <Sidebar />
        <main className="page-with-sidebar">
          <div className="settings-container">
            <div className="settings-loading">
              <div className="settings-loading-avatar" />
              <div className="settings-loading-line" />
              <div className="settings-loading-line short" />
            </div>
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
        <div className="settings-container">

          {/* Header */}
          <div className="settings-header">
            <button className="settings-back-btn" onClick={() => navigate(-1)}>
              <ArrowLeft size={20} />
            </button>
            <h1 className="settings-title">Settings</h1>
          </div>

          {/* Avatar */}
          <div className="settings-avatar-section">
            <div className="settings-avatar-wrap" onClick={() => fileRef.current.click()}>
              {avatarPreview ? (
                <img src={avatarPreview} alt="avatar" className="settings-avatar-img" />
              ) : (
                <div className="settings-avatar-placeholder"><User size={40} /></div>
              )}
              <div className="settings-avatar-overlay">
                <Camera size={20} />
                <span>Change</span>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleAvatarChange}
            />
            <p className="settings-avatar-hint">Tap to change profile photo</p>
          </div>

          {/* Section: Profile Info */}
          <div className="settings-section">
            <div className="settings-section-header">
              <User size={16} />
              <span>Profile Information</span>
            </div>
            <div className="settings-form">
              <div className="settings-row">
                <div className="settings-field">
                  <label>First Name</label>
                  <input
                    name="first_name"
                    value={form.first_name}
                    onChange={handleChange}
                    placeholder="First name"
                  />
                </div>
                <div className="settings-field">
                  <label>Last Name</label>
                  <input
                    name="last_name"
                    value={form.last_name}
                    onChange={handleChange}
                    placeholder="Last name"
                  />
                </div>
              </div>

              <div className="settings-field">
                <label>Username</label>
                <div className="settings-input-wrap">
                  <span className="settings-input-prefix">@</span>
                  <input
                    name="username"
                    value={form.username}
                    onChange={handleChange}
                    placeholder="username"
                  />
                </div>
              </div>

              <div className="settings-field">
                <label>Bio</label>
                <textarea
                  name="bio"
                  value={form.bio}
                  onChange={handleChange}
                  placeholder="Tell people a little about yourself..."
                  maxLength={160}
                  rows={3}
                />
                <span className="settings-char-count">{form.bio.length}/160</span>
              </div>
            </div>
          </div>

          {/* Section: Privacy */}
          <div className="settings-section">
            <div className="settings-section-header">
              <Shield size={16} />
              <span>Privacy</span>
            </div>
            <div className="settings-form">
              <div className="settings-privacy-row" onClick={handlePrivacyToggle}>
                <div className="settings-privacy-info">
                  <div className="settings-privacy-icon">
                    {form.is_private ? <Lock size={20} /> : <Globe size={20} />}
                  </div>
                  <div className="settings-privacy-text">
                    <span className="settings-privacy-label">
                      {form.is_private ? 'Private Account' : 'Public Account'}
                    </span>
                    <span className="settings-privacy-desc">
                      {form.is_private
                        ? 'Only approved followers can see your posts'
                        : 'Anyone can see your posts and follow you'}
                    </span>
                  </div>
                </div>
                <div className={`settings-toggle ${form.is_private ? 'on' : 'off'}`}>
                  <div className="settings-toggle-knob" />
                </div>
              </div>
            </div>
          </div>

          {/* Feedback & Save */}
          <div className="settings-actions">
            {error   && <p className="settings-error">{error}</p>}
            {success && <p className="settings-success">Profile updated!</p>}

            <button
              className="settings-save-btn"
              onClick={handleSave}
              disabled={saving}
            >
              <Save size={18} />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>

        </div>
      </main>
      <MobileNav />
    </div>
  );
});

export default SettingsPage;
