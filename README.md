# Nearo Social

A full-stack social networking app built with React, Node.js, and MySQL — running entirely in Docker. Nearo supports posts, media uploads, threaded comments, likes, circle-based audience control, real-time notifications, hashtags, and a private/public account model.

<!-- [IMAGE: App hero screenshot — feed page logged in, showing posts with media, circle badges, and the sidebar] -->
<img width="1847" height="883" alt="image" src="https://github.com/user-attachments/assets/3bdd7ab2-6697-4168-9915-ce8fb0cec137" />



---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Pages](#pages)
- [Circles](#circles)
- [Notifications](#notifications)

---

## Features

- **Auth** — Register, login, Google OAuth
- **Posts** — Text and media posts (images/video), edit, delete, hashtag parsing
- **Circles** — Share posts with named groups of followers only
- **Feed** — All posts + circle-filtered view
- **Profiles** — Public and private accounts, follow/unfollow, follow requests
- **Comments** — Threaded replies, likes on comments
- **Notifications** — Real-time via Socket.io (likes, comments, replies, follows, follow requests)
- **Search** — User and hashtag search
- **Hashtag pages** — Browse posts by hashtag
- **Settings** — Avatar upload, bio, username, private account toggle

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router v6, MobX, Vite |
| Backend | Node.js, Express |
| Database | MySQL 8 |
| Real-time | Socket.io |
| File uploads | Multer |
| Auth | JWT, Google OAuth (google-auth-library) |
| Containerisation | Docker, Docker Compose |

---

## Project Structure

```
nearo-social/
├── docker-compose.yml
├── backend/
│   ├── controllers/       # Route handlers
│   ├── models/            # MySQL query logic
│   ├── routes/            # Express routers
│   ├── middleware/        # Auth, error handling
│   ├── utils/             # Upload config, notify helper
│   └── uploads/           # User-uploaded media (git-ignored)
└── frontend/
    ├── src/
    │   ├── pages/         # Full page components
    │   ├── components/    # Reusable UI components
    │   ├── stores/        # MobX stores (auth, notifications)
    │   ├── styles/        # CSS files per page/component
    │   └── utils/         # API client, constants
    └── public/
```

---

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose)
- Git

### 1. Clone the repo

```bash
git clone https://github.com/YOUR_USERNAME/nearo-social.git
cd nearo-social
```

### 2. Create the environment file

```bash
cp backend/.env.example backend/.env
```

Then open `backend/.env` and fill in your values (see [Environment Variables](#environment-variables) below).

### 3. Start everything

```bash
docker-compose up --build
```

This starts three containers:

| Container | Service | Port |
|---|---|---|
| `nearo-db` | MySQL 8 | 3306 |
| `nearo-api` | Node/Express API | 3000 |
| `nearo-client` | React/Vite dev server | 5173 |

### 4. Open the app

```
http://localhost:5173
```

On first run the database will be empty — register an account to get started.

---

## Environment Variables

Create `backend/.env` with the following:

```env
# Database (matches docker-compose.yml defaults)
DB_HOST=db
DB_USER=root
DB_PASS=root
DB_NAME=nearo_app

# JWT
JWT_SECRET=your_secret_key_here

# Google OAuth (optional — only needed if using Google login)
GOOGLE_CLIENT_ID=your_google_client_id
```

> `backend/.env` is git-ignored and will never be committed.

---

## Pages

### Feed

The main timeline. Two tabs: **All** (posts from followed users) and **Circles** (circle-restricted posts you have access to). The Circles tab has a filter dropdown to narrow by individual circle.

<!-- [IMAGE: Feed page — All tab showing mixed posts with avatars, hashtags highlighted in purple, and circle badges on gated posts] -->
<img width="1850" height="883" alt="image" src="https://github.com/user-attachments/assets/aaefed3e-1bb5-499a-b0b7-995c05103bb9" />


<!-- [IMAGE: Feed page — Circles tab with the filter dropdown open showing circle names] -->
<img width="1846" height="883" alt="image" src="https://github.com/user-attachments/assets/e33745ac-e894-42da-90bc-25bce0ee39ed" />


### Profile

Shows a user's posts, media, circles (if you're in any of their circles), and liked posts (own profile only). Public profiles are fully visible; private profiles show a gate until a follow request is accepted.

<!-- [IMAGE: Own profile page — Posts tab with the Edit Profile button visible] -->
<img width="1849" height="883" alt="image" src="https://github.com/user-attachments/assets/489b07ad-7b9d-48db-b3ec-c359fc841946" />


<!-- [IMAGE: Another user's profile — Circles tab visible because viewer is in one of their circles] -->
<img width="1849" height="885" alt="image" src="https://github.com/user-attachments/assets/e2ab03ad-0c6a-4b42-a5f8-3ad587e064bd" />


<!-- [IMAGE: Private account profile gate — showing the lock icon and pending request state] -->
<img width="1863" height="883" alt="image" src="https://github.com/user-attachments/assets/07c5d019-b5ef-41e4-86a2-c47e650ae2ad" />


### Create Post

Compose a text post or attach images/video. Choose visibility: **Regular** (all followers) or **Circles** (select one or more circles). Hashtag autocomplete is built in.

<!-- [IMAGE: Create post page — visibility picker open showing circle options] -->
<img width="1848" height="887" alt="image" src="https://github.com/user-attachments/assets/285fd4d6-b28c-49e1-96bb-ce5fadde690a" />


### Notifications

Grouped by date (Today / Yesterday / This week / Older). Inline Accept/Decline buttons for follow requests — resolved requests disappear immediately.

<!-- [IMAGE: Notifications page showing a mix of like, comment, reply, and follow request notifications] -->
<img width="1849" height="885" alt="image" src="https://github.com/user-attachments/assets/4d168147-5416-4d65-9711-6eabc96b5c5b" />

### Socials

Four tabs: **Mutuals**, **Following**, **Followers**, **Requests** (pending incoming follow requests).

<!-- [IMAGE: Socials page — Mutuals tab with user cards] -->
<img width="1864" height="882" alt="image" src="https://github.com/user-attachments/assets/9abbb2b7-3d98-43f3-9f94-2eb40a03cf9a" />

### Search

Live search for users and hashtags as you type.

<!-- [IMAGE: Search bar open with results showing user avatars and hashtag suggestions] -->
<img width="1848" height="886" alt="image" src="https://github.com/user-attachments/assets/c8f94755-73c1-4571-b88e-0f238f222d1c" />

### Settings

Update display name, username, bio, avatar, and private account toggle.

<!-- [IMAGE: Settings page with avatar upload area and form fields] -->
<img width="1866" height="882" alt="image" src="https://github.com/user-attachments/assets/af748c3a-359b-420b-b14a-d82fcaa04e95" />


---

## Circles

Circles are named groups you create from your followers. When you post to a circle, only members of that circle can see it — in their feed and on your profile.

- You can add any accepted follower to a circle
- A post can belong to multiple circles at once
- Members see a lock badge showing which circle(s) a post belongs to
- Viewing another user's profile: a **Circles tab** appears only if you're in at least one of their circles, showing only the posts from circles you're a member of

<!-- [IMAGE: Circles management UI in the Socials page — showing a circle card with its member list] -->
<img width="1866" height="886" alt="image" src="https://github.com/user-attachments/assets/926244c7-338b-47ae-9d21-bf6fb3e3cfcf" />


---

## Notifications

Notifications are delivered in real-time over Socket.io and also persisted to the database.

| Event | Trigger |
|---|---|
| Like post | Someone likes your post |
| Like comment | Someone likes your comment |
| Comment on post | Someone comments on your post |
| Reply to comment | Someone replies to your comment |
| New follower | Someone follows your public account |
| Follow request | Someone requests to follow your private account |
| Follow accepted | Your follow request was accepted |
