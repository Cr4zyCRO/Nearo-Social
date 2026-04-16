
// src/App.jsx - UPDATED WITH NEW ROUTES
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { observer } from 'mobx-react-lite';
import HomePage from './pages/HomePage';
import AuthPage from './pages/AuthPage';
import NotificationsPage from './pages/NotificationsPage';
import CreatePage from './pages/CreatePage';
import authStore from './stores/authStore';
import SocialsPage from './pages/SocialsPage';
import ProfilePage from './pages/ProfilePage';
import notificationStore from './stores/notificationStore';
import SettingsPage from './pages/SettingsPage';
import HashtagPage from './pages/HashtagPage';

import { useEffect } from 'react';
import io from 'socket.io-client';

const socket = io('http://localhost:3000', { autoConnect: false, transports: ['websocket'] });

const App = observer(() => {

  useEffect(() => {
    if (!authStore.isAuthenticated || !authStore.user?.id) return;

    socket.connect();

    socket.on('connect', () => {
      console.log('✅ Socket connected:', socket.id);
      socket.emit('identify', authStore.user.id);
      console.log('Socket connected, identified as', authStore.user.id);
    });

    notificationStore.fetchUnreadCount();
    const interval = setInterval(() => notificationStore.fetchUnreadCount(), 60000);

    socket.on('notification', (data) => {
      console.log('🔔 Socket notification received:', data);
      notificationStore.addNotification({
        id:                crypto.randomUUID(),
        type:              data.type,
        seen:              false,
        created_at:        new Date().toISOString(),
        post_id:           data.postId    ?? null,
        comment_id:        data.commentId ?? null,
        sender_username:   data.user?.username ?? null,
        sender_avatar_url: data.user?.avatar   ?? null,
        post_content:      null,
      });
    });

    return () => {
      socket.off('connect');
      socket.off('notification');
      socket.disconnect();
      clearInterval(interval);
    };
  }, [authStore.isAuthenticated, authStore.user?.id]);

  return (
    <BrowserRouter>
      <Routes>
         {/* Home */}
        <Route path="/" element={<HomePage />} />
        
        {/* Auth */}
        <Route 
          path="/auth" 
          element={
            authStore.isAuthenticated ? 
            <Navigate to="/" replace /> : 
            <AuthPage />
          } 
        />

        {/* Protected Routes */}
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/socials" element={<SocialsPage />} />

        {/* Hashtag route */}
        <Route path="/hashtag/:tag" element={<HashtagPage />} />

        {/* Settings */}
        <Route path="/settings" element={<SettingsPage />} />

        {/* Profile route */}
        <Route path="/:username" element={<ProfilePage />} />
        

        {/* Catch all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
});

export default App;
