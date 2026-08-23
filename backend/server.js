import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import os from 'os';

const app = express();
app.use(cors());

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  },
  maxHttpBufferSize: 1e7
});

function getLocalIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      const family = iface.family;
      if ((family === 'IPv4' || family === 4) && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const rooms = new Map();

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Create Room
  socket.on('create-room', () => {
    const roomId = Math.random().toString(36).substring(2, 7).toUpperCase();
    rooms.set(roomId, {
      id: roomId,
      users: [{ id: socket.id, role: 'creator' }]
    });
    
    socket.join(roomId);
    const localIp = getLocalIp();
    socket.emit('room-created', { roomId, localIp });
    console.log(`Room created: ${roomId} by creator: ${socket.id}`);
  });

  // Join Room
  socket.on('join-room', ({ roomId }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);

    if (!room) {
      socket.emit('error-msg', { message: 'Room not found.' });
      return;
    }

    if (room.users.length >= 2) {
      socket.emit('error-msg', { message: 'Room is full.' });
      return;
    }

    room.users.push({ id: socket.id, role: 'joiner' });
    socket.join(cleanRoomId);
    
    socket.emit('room-joined', { roomId: cleanRoomId, role: 'joiner' });
    
    io.to(cleanRoomId).emit('room-ready', {
      roomId: cleanRoomId,
      creatorId: room.users[0].id,
      joinerId: socket.id
    });
    
    console.log(`User ${socket.id} joined room ${cleanRoomId}`);
  });

  // Camera activation and WebRTC initiation
  socket.on('camera-active', ({ roomId }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (!room) return;

    const user = room.users.find(u => u.id === socket.id);
    if (user) {
      user.cameraActive = true;
    }

    if (room.users.length === 2 && room.users.every(u => u.cameraActive)) {
      io.to(cleanRoomId).emit('initiate-webrtc', {
        roomId: cleanRoomId,
        creatorId: room.users[0].id,
        joinerId: room.users[1].id
      });
    }
  });

  // WebRTC Signaling Relays
  socket.on('webrtc-offer', ({ roomId, offer }) => {
    socket.to(roomId).emit('webrtc-offer', { offer });
  });

  socket.on('webrtc-answer', ({ roomId, answer }) => {
    socket.to(roomId).emit('webrtc-answer', { answer });
  });

  socket.on('webrtc-ice-candidate', ({ roomId, candidate }) => {
    socket.to(roomId).emit('webrtc-ice-candidate', { candidate });
  });

  socket.on('request-room-ready-trigger', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (room && room.users.length === 2) {
      io.to(roomId).emit('initiate-webrtc', {
        roomId,
        creatorId: room.users[0].id,
        joinerId: room.users[1].id
      });
    }
  });

  // Set Nickname
  socket.on('set-nickname', ({ roomId, nickname }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (!room) return;

    const user = room.users.find(u => u.id === socket.id);
    if (user) {
      user.nickname = nickname.trim().substring(0, 12);
      console.log(`User ${socket.id} set nickname to: ${user.nickname}`);
    }

    const userList = room.users.map(u => ({
      id: u.id,
      role: u.role,
      nickname: u.nickname || ''
    }));
    io.to(cleanRoomId).emit('users-updated', { users: userList });

    const allSet = room.users.every(u => !!u.nickname);
    if (room.users.length === 2 && allSet) {
      io.to(cleanRoomId).emit('navigate-to', { view: 'dashboard' });
      console.log(`Both players ready with nicknames in room ${cleanRoomId}`);
    }
  });

  // Feature selection and navigation handlers
  socket.on('request-feature', ({ roomId, feature }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    let targetView = 'dashboard';
    if (feature === 'photobooth') targetView = 'booth';
    if (feature === 'quiz') targetView = 'quiz-setup';
    io.to(cleanRoomId).emit('navigate-to', { view: targetView });
  });

  socket.on('request-dashboard', ({ roomId }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (room) {
      room.users.forEach(u => {
        u.quizReady = false;
        u.quizNextRound = false;
      });
    }
    io.to(cleanRoomId).emit('navigate-to', { view: 'dashboard' });
  });

  socket.on('disconnecting', () => {
    for (const roomId of socket.rooms) {
      if (roomId === socket.id) continue;
      const room = rooms.get(roomId);
      if (room) {
        room.users = room.users.filter(u => u.id !== socket.id);
        socket.to(roomId).emit('peer-disconnected');
        if (room.users.length === 0) {
          rooms.delete(roomId);
        }
      }
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Photobooth Socket.io Server listening on port ${PORT}`);
});
