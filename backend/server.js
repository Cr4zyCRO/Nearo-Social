const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();
require('./config/database');

const authentificationRoutes = require('./routes/authRoutes');
const postRoutes = require('./routes/postRoutes');
const userRoutes = require('./routes/userRoutes');
const circleRoutes = require('./routes/circleRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();
const PORT = process.env.PORT;

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Tracks which users are currently online: userId → socket.id
// Used by notifyUser to deliver real-time notifications via Socket.io.
const onlineUsers = new Map();

// Handles Socket.io lifecycle events.
// 'identify' — client sends their userId after connecting so we can map them to a socket.
// 'disconnect' — removes the user from the onlineUsers map when they go offline.
io.on('connection', (socket) => {
  console.log('User connected: ', socket.id);

  socket.on('identify', (userId) => {
    onlineUsers.set(userId, socket.id);
    console.log('👤 User identified:', userId, '→ socket:', socket.id);
    console.log('🗺️ Online users:', [...onlineUsers.entries()]);
  });

  socket.on('disconnect', () => {
    for (let [key, value] of onlineUsers.entries()) {
      if (value === socket.id) {
        onlineUsers.delete(key);
        break;
      }
    }
  });
});

// Injects io and onlineUsers onto every request object so controllers can
// emit real-time notifications without importing the server directly.
// Global middleware: CORS, JSON body parsing, HTTP request logging, and static file serving.
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Injects io and onlineUsers onto every request object so controllers can
// emit real-time notifications without importing the server directly.
app.use((req, res, next) => {
  req.io = io;
  req.onlineUsers = onlineUsers;
  next();
});

//Test Route for API
app.get('/', (req, res) => {
  res.json({ message: 'Nearo Social API is running!!\n' });
});

app.use('/api/auth', authentificationRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/user', userRoutes);
app.use('/api/circles', circleRoutes);
app.use('/api/notifications', notificationRoutes);

server.listen(PORT, () => console.log('Server running at port 3000'));
