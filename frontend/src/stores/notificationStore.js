import { makeAutoObservable, runInAction } from 'mobx';
import api from '../utils/api';

class NotificationStore {
  notifications = [];
  unreadCount = 0;
  loading = false;

  constructor() {
    makeAutoObservable(this);
  }

  async fetchUnreadCount() {
    try {
      const res = await api.get('/notifications/unread-count');
      runInAction(() => {
        this.unreadCount = res.data.count;
      });
    } catch (err) {
      console.error(err);
    }
  }

  async fetchNotifications() {
    this.loading = true;
    try {
      const res = await api.get('/notifications');
      runInAction(() => {
        this.notifications = res.data;
        this.unreadCount = res.data.filter((n) => !n.seen).length;
        this.loading = false;
      });
    } catch (err) {
      runInAction(() => {
        this.loading = false;
      });
      console.error(err);
    }
  }

  async markAsSeen(id) {
    try {
      await api.patch(`/notifications/${id}/seen`);
      runInAction(() => {
        const n = this.notifications.find((n) => n.id === id);
        if (n && !n.seen) {
          n.seen = true;
          this.unreadCount = Math.max(0, this.unreadCount - 1);
        }
      });
    } catch (err) {
      console.error(err);
    }
  }

  async markAllAsSeen() {
    try {
      await api.patch('/notifications/mark-all-seen');
      runInAction(() => {
        this.notifications.forEach((n) => (n.seen = true));
        this.unreadCount = 0;
      });
    } catch (err) {
      console.error(err);
    }
  }

  removeNotification(id) {
    runInAction(() => {
      const n = this.notifications.find((n) => n.id === id);
      if (n && !n.seen) this.unreadCount = Math.max(0, this.unreadCount - 1);
      this.notifications = this.notifications.filter((n) => n.id !== id);
    });
  }

  // Called directly from socket event
  addNotification(notification) {
    runInAction(() => {
      this.notifications.unshift(notification);
      this.unreadCount += 1;
    });
  }
}

export default new NotificationStore();
