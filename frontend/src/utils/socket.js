import { io } from 'socket.io-client';

// Connect directly to the client's current location origin.
// Vite's proxy handler will automatically route /socket.io/ websocket connections 
// from HTTPS (port 5173) to HTTP (port 5000).
export const socket = io(window.location.origin, {
  autoConnect: false,
  reconnectionAttempts: 5,
  timeout: 10000
});
