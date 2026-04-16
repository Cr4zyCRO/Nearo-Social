import authStore from './authStore';

class RootStore {
  constructor() {
    this.authStore = authStore;
    // You can add more stores here later:
    // this.postStore = postStore;
    // this.userStore = userStore;
  }
}

export default new RootStore();
