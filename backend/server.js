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
    origin: '*', // Allow connections from any host (e.g. mobile devices on local network)
    methods: ['GET', 'POST']
  },
  maxHttpBufferSize: 1e7 // Increase payload limit to 10MB to accommodate base64 image transfers safely
});

// Helper to get the machine's local network IP address
function getLocalIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Look for IPv4 addresses that are not internal loopback
      const family = iface.family;
      if ((family === 'IPv4' || family === 4) && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// Pool of fun personal questions for LDR couples
const QUESTION_POOL = [
  "What is my absolute favorite food to eat?",
  "What is my dream travel destination?",
  "What is my biggest pet peeve?",
  "What is my favorite hobby or pastime?",
  "If I could have any superpower, what would it be?",
  "What is my go-to comfort movie or show?",
  "What is my favorite season of the year?",
  "Am I a morning person or a night owl?",
  "What is my absolute favorite color?",
  "What is my dream job or career?",
  "What is my favorite musical artist or band?",
  "What is my biggest irrational fear?",
  "What is the first thing I do when I wake up?",
  "What was my favorite subject in school?",
  "What is my favorite dessert?"
];

// Room storage
// roomId -> { id, users: [ { id, role } ], captures: [], selections: [] }
const rooms = new Map();

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // 1. Create Room
  socket.on('create-room', () => {
    // Generate a random 5-character alphanumeric room ID
    const roomId = Math.random().toString(36).substring(2, 7).toUpperCase();
    rooms.set(roomId, {
      id: roomId,
      users: [{ id: socket.id, role: 'creator' }],
      captures: [], // index-keyed capture pairs: { index, creatorImage, joinerImage }
      selections: [], // indices of chosen photos (exactly 4)
      quiz: {
        rounds: 5,
        currentRound: 0,
        questions: [],
        answers: [],
        guesses: [],
        scores: { creator: 0, joiner: 0 }
      }
    });
    
    socket.join(roomId);
    
    const localIp = getLocalIp();
    socket.emit('room-created', { roomId, localIp });
    console.log(`Room created: ${roomId} (IP: ${localIp}) by creator: ${socket.id}`);
  });

  // 2. Join Room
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

    // Add user as joiner
    room.users.push({ id: socket.id, role: 'joiner' });
    socket.join(cleanRoomId);
    
    socket.emit('room-joined', { roomId: cleanRoomId, role: 'joiner' });
    
    // Notify the room that both participants are ready to begin
    io.to(cleanRoomId).emit('room-ready', {
      roomId: cleanRoomId,
      creatorId: room.users[0].id,
      joinerId: socket.id
    });
    
    console.log(`User ${socket.id} joined room ${cleanRoomId}`);
  });

  // 2b. Track when camera becomes active on each device
  socket.on('camera-active', ({ roomId }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (!room) return;

    const user = room.users.find(u => u.id === socket.id);
    if (user) {
      user.cameraActive = true;
      console.log(`User ${socket.id} camera active in room ${cleanRoomId}`);
    }

    // Trigger WebRTC only when BOTH users have their cameras fully running
    if (room.users.length === 2 && room.users.every(u => u.cameraActive)) {
      io.to(cleanRoomId).emit('initiate-webrtc', {
        roomId: cleanRoomId,
        creatorId: room.users[0].id,
        joinerId: room.users[1].id
      });
      console.log(`Both cameras active in room ${cleanRoomId}. Initiating WebRTC Handshake.`);
    }
  });

  // 3. WebRTC Signaling Relays
  // We forward these messages directly to the other client in the socket's room
  socket.on('webrtc-offer', ({ roomId, offer }) => {
    socket.to(roomId).emit('webrtc-offer', { offer });
  });

  socket.on('webrtc-answer', ({ roomId, answer }) => {
    socket.to(roomId).emit('webrtc-answer', { answer });
  });

  socket.on('webrtc-ice-candidate', ({ roomId, candidate }) => {
    socket.to(roomId).emit('webrtc-ice-candidate', { candidate });
  });

  // 4. Capture Controls
  socket.on('start-countdown', ({ roomId }) => {
    // Reset/prepare the captures array if starting a new series of shots
    const room = rooms.get(roomId);
    if (room) {
      io.to(roomId).emit('countdown-started');
      console.log(`Countdown triggered in room ${roomId}`);
    }
  });

  socket.on('upload-capture', ({ roomId, index, imgData }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    // Find if sender is creator or joiner
    const sender = room.users.find(u => u.id === socket.id);
    if (!sender) return;

    if (!room.captures[index]) {
      room.captures[index] = { index, creatorImage: null, joinerImage: null };
    }

    if (sender.role === 'creator') {
      room.captures[index].creatorImage = imgData;
    } else {
      room.captures[index].joinerImage = imgData;
    }

    const capture = room.captures[index];
    console.log(`Upload received for frame ${index} in room ${roomId} from ${sender.role}`);

    // If both users have successfully uploaded their frame, pair them up
    if (capture.creatorImage && capture.joinerImage) {
      io.to(roomId).emit('capture-paired', {
        index,
        creatorImage: capture.creatorImage,
        joinerImage: capture.joinerImage
      });
      console.log(`Capture ${index} paired and broadcast in room ${roomId}`);
    }
  });

  // 5. Cooperative Selection Sync
  socket.on('toggle-selection', ({ roomId, index }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const listIdx = room.selections.indexOf(index);
    if (listIdx > -1) {
      // Deselect
      room.selections.splice(listIdx, 1);
    } else {
      // Select, but limit to 4
      if (room.selections.length < 4) {
        room.selections.push(index);
      }
    }

    io.to(roomId).emit('selection-updated', { selections: room.selections });
    console.log(`Selection updated in room ${roomId}: [${room.selections.join(', ')}]`);
  });

  // Transition to selection view
  socket.on('request-selection', ({ roomId }) => {
    io.to(roomId).emit('go-to-selection');
    console.log(`Room ${roomId} requested transition to selection.`);
  });

  // 6. Navigation / Finish Layout Sync
  socket.on('request-generate', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (room && room.selections.length === 4) {
      io.to(roomId).emit('start-generation');
      console.log(`Strip generation approved for room ${roomId}`);
    }
  });

  // 7. Restart Sync (Take more pictures)
  socket.on('request-restart', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (room) {
      room.captures = [];
      room.selections = [];
      // Reset camera status tracking to prevent race conditions on remount
      room.users.forEach(u => {
        u.cameraActive = false;
      });
      io.to(roomId).emit('restart-booth');
      console.log(`Room ${roomId} restarted session and reset user camera states.`);
    }
  });

  // Trigger room ready manually (e.g., on reconnect/handshake refresh)
  socket.on('request-room-ready-trigger', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (room && room.users.length === 2) {
      io.to(roomId).emit('initiate-webrtc', {
        roomId,
        creatorId: room.users[0].id,
        joinerId: room.users[1].id
      });
      console.log(`Manual initiate-webrtc trigger fired for room ${roomId}`);
    }
  });

  // ==========================================
  // [NEW] FEATURE NAVIGATION & HUB HANDLERS
  // ==========================================
  socket.on('request-feature', ({ roomId, feature }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    let targetView = 'dashboard';
    if (feature === 'photobooth') targetView = 'booth';
    if (feature === 'quiz') targetView = 'quiz-setup';
    io.to(cleanRoomId).emit('navigate-to', { view: targetView });
    console.log(`Room ${cleanRoomId} navigated to feature: ${feature} (${targetView})`);
  });

  socket.on('request-dashboard', ({ roomId }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (room) {
      // Clean up feature-specific states
      room.captures = [];
      room.selections = [];
      room.quiz = {
        rounds: 5,
        currentRound: 0,
        questions: [],
        answers: [],
        guesses: [],
        scores: { creator: 0, joiner: 0 }
      };
      room.users.forEach(u => {
        u.quizReady = false;
        u.quizNextRound = false;
      });
    }
    io.to(cleanRoomId).emit('navigate-to', { view: 'dashboard' });
    console.log(`Room ${cleanRoomId} returned to dashboard menu`);
  });

  socket.on('set-nickname', ({ roomId, nickname }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (!room) return;

    const user = room.users.find(u => u.id === socket.id);
    if (user) {
      user.nickname = nickname.trim().substring(0, 12);
      console.log(`User ${socket.id} set nickname to: ${user.nickname} in room ${cleanRoomId}`);
    }

    // Broadcast the updated user list with nicknames
    const userList = room.users.map(u => ({
      id: u.id,
      role: u.role,
      nickname: u.nickname || ''
    }));
    io.to(cleanRoomId).emit('users-updated', { users: userList });

    // Transition to dashboard automatically once BOTH users have set their nicknames
    const allSet = room.users.every(u => !!u.nickname);
    if (room.users.length === 2 && allSet) {
      io.to(cleanRoomId).emit('navigate-to', { view: 'dashboard' });
      console.log(`Both players ready with nicknames in room ${cleanRoomId}. Navigating to dashboard.`);
    }
  });

  // ==========================================
  // [NEW] "KNOW ME QUIZ" SYNCHRONIZED LOGIC
  // ==========================================
  socket.on('quiz-select-rounds', ({ roomId, rounds }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (room) {
      room.quiz.rounds = rounds;
      io.to(cleanRoomId).emit('quiz-rounds-updated', { rounds });
      console.log(`Room ${cleanRoomId} rounds updated to ${rounds}`);
    }
  });

  socket.on('quiz-player-ready', ({ roomId }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (!room) {
      console.log(`Room not found for quiz-player-ready check: ${cleanRoomId}`);
      return;
    }

    const user = room.users.find(u => u.id === socket.id);
    if (user) {
      user.quizReady = !user.quizReady; // Toggle readiness instead of hardcoding true
      console.log(`User ${socket.id} (role: ${user.role}, nickname: ${user.nickname}) quizReady toggled to: ${user.quizReady} in room ${cleanRoomId}`);
    }

    // Broadcast readiness checks to clients
    const readiness = room.users.map(u => ({ id: u.id, role: u.role, ready: !!u.quizReady }));
    io.to(cleanRoomId).emit('quiz-readiness-updated', { readiness });

    // Start game when BOTH users are ready
    const allReady = room.users.length === 2 && room.users.every(u => u.quizReady);
    console.log(`Room ${cleanRoomId} readiness state: usersCount=${room.users.length}, allReady=${allReady}`);

    if (allReady) {
      const rounds = room.quiz.rounds || 5;
      const shuffled = [...QUESTION_POOL].sort(() => 0.5 - Math.random());
      
      room.quiz = {
        rounds,
        currentRound: 0,
        questions: shuffled.slice(0, rounds),
        answers: Array(rounds).fill(null).map(() => ({ creator: '', joiner: '' })),
        guesses: Array(rounds).fill(null).map(() => ({ creator: '', joiner: '' })),
        scores: { creator: 0, joiner: 0 }
      };

      // Reset ready statuses for round transitions
      room.users.forEach(u => {
        u.quizReady = false;
      });
      // Broadcast reset readiness list to clear clients' local state
      const resetReadiness = room.users.map(u => ({ id: u.id, role: u.role, ready: false }));
      io.to(cleanRoomId).emit('quiz-readiness-updated', { readiness: resetReadiness });

      // Send the first question to both clients
      io.to(cleanRoomId).emit('quiz-start-round', {
        roundIndex: 0,
        totalRounds: rounds,
        question: room.quiz.questions[0],
        scores: room.quiz.scores
      });

      io.to(cleanRoomId).emit('navigate-to', { view: 'quiz-secret' });
      console.log(`Quiz successfully initiated in room ${cleanRoomId} with ${rounds} rounds`);
    }
  });

  socket.on('quiz-submit-answer', ({ roomId, roundIndex, answer }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (!room) return;

    const sender = room.users.find(u => u.id === socket.id);
    if (!sender) return;

    if (!room.quiz.answers[roundIndex]) {
      room.quiz.answers[roundIndex] = { creator: '', joiner: '' };
    }

    if (sender.role === 'creator') {
      room.quiz.answers[roundIndex].creator = answer;
    } else {
      room.quiz.answers[roundIndex].joiner = answer;
    }

    console.log(`Answer submitted by ${sender.role} for round ${roundIndex}`);

    const ans = room.quiz.answers[roundIndex];
    if (ans.creator && ans.joiner) {
      // Both users submitted their own answers. Proceed to Phase 2: Guessing
      io.to(cleanRoomId).emit('quiz-start-guessing', {
        roundIndex,
        question: room.quiz.questions[roundIndex]
      });
      io.to(cleanRoomId).emit('navigate-to', { view: 'quiz-guessing' });
      console.log(`Answers complete for round ${roundIndex}. Moving to guessing phase.`);
    } else {
      // Let the partner know their partner finished typing their answer
      socket.to(cleanRoomId).emit('quiz-partner-answered');
    }
  });

  socket.on('quiz-submit-guess', ({ roomId, roundIndex, guess }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (!room) return;

    const sender = room.users.find(u => u.id === socket.id);
    if (!sender) return;

    if (!room.quiz.guesses[roundIndex]) {
      room.quiz.guesses[roundIndex] = { creator: '', joiner: '' };
    }

    if (sender.role === 'creator') {
      room.quiz.guesses[roundIndex].creator = guess;
    } else {
      room.quiz.guesses[roundIndex].joiner = guess;
    }

    console.log(`Guess submitted by ${sender.role} for round ${roundIndex}`);

    const g = room.quiz.guesses[roundIndex];
    if (g.creator && g.joiner) {
      // Both users guessed! Verify guesses and award points
      const ans = room.quiz.answers[roundIndex];
      
      const cAns = (ans.creator || '').trim().toLowerCase();
      const jAns = (ans.joiner || '').trim().toLowerCase();
      const cGue = (g.creator || '').trim().toLowerCase();
      const jGue = (g.joiner || '').trim().toLowerCase();

      const creatorCorrect = (cGue === jAns) && jAns !== '';
      const joinerCorrect = (jGue === cAns) && cAns !== '';

      if (creatorCorrect) room.quiz.scores.creator += 1;
      if (joinerCorrect) room.quiz.scores.joiner += 1;

      // Broadcast the results of this round to both clients
      io.to(cleanRoomId).emit('quiz-round-results', {
        roundIndex,
        question: room.quiz.questions[roundIndex],
        creatorAnswer: ans.creator,
        joinerAnswer: ans.joiner,
        creatorGuess: g.creator,
        joinerGuess: g.joiner,
        creatorCorrect,
        joinerCorrect,
        scores: room.quiz.scores
      });

      io.to(cleanRoomId).emit('navigate-to', { view: 'quiz-summary' });
      console.log(`Round ${roundIndex} grading complete. Scores: Creator ${room.quiz.scores.creator}, Joiner ${room.quiz.scores.joiner}`);
    } else {
      // Let the partner know their partner finished guessing
      socket.to(cleanRoomId).emit('quiz-partner-guessed');
    }
  });

  socket.on('quiz-next-round', ({ roomId }) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);
    if (!room) return;

    const user = room.users.find(u => u.id === socket.id);
    if (user) {
      user.quizNextRound = true;
      console.log(`User ${socket.id} requested next round in room ${cleanRoomId}`);
    }

    // Wait for both players to click next round
    if (room.users.length === 2 && room.users.every(u => u.quizNextRound)) {
      // Reset flags for next round
      room.users.forEach(u => {
        u.quizNextRound = false;
      });

      const nextRound = room.quiz.currentRound + 1;
      if (nextRound < room.quiz.rounds) {
        room.quiz.currentRound = nextRound;
        io.to(cleanRoomId).emit('quiz-start-round', {
          roundIndex: nextRound,
          totalRounds: room.quiz.rounds,
          question: room.quiz.questions[nextRound],
          scores: room.quiz.scores
        });
        io.to(cleanRoomId).emit('navigate-to', { view: 'quiz-secret' });
        console.log(`Room ${cleanRoomId} advanced to round ${nextRound}`);
      } else {
        // Game Over! Determine winner
        const cScore = room.quiz.scores.creator;
        const jScore = room.quiz.scores.joiner;
        let winner = 'draw';
        if (cScore > jScore) winner = 'creator';
        if (jScore > cScore) winner = 'joiner';

        io.to(cleanRoomId).emit('quiz-game-over', {
          scores: room.quiz.scores,
          winner
        });
        io.to(cleanRoomId).emit('navigate-to', { view: 'quiz-results' });
        console.log(`Quiz game over in room ${cleanRoomId}. Winner: ${winner}`);
      }
    }
  });

  // 8. Disconnect handling
  socket.on('disconnecting', () => {
    for (const roomId of socket.rooms) {
      if (roomId === socket.id) continue;
      const room = rooms.get(roomId);
      if (room) {
        // Remove user from room users
        room.users = room.users.filter(u => u.id !== socket.id);
        
        // Notify the remaining user
        socket.to(roomId).emit('peer-disconnected');
        
        // If room is empty, delete it
        if (room.users.length === 0) {
          rooms.delete(roomId);
          console.log(`Room ${roomId} destroyed (all users left)`);
        } else {
          console.log(`User ${socket.id} left room ${roomId}. User remaining.`);
        }
      }
    }
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Photobooth Socket.io Server listening on port ${PORT}`);
});
