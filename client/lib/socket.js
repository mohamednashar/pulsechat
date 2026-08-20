import { io } from 'socket.io-client';

let socket = null;

export function connectSocket() {
  if (socket) return socket;
  socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000', {
    withCredentials: true,
    autoConnect: false,
    transports: ['websocket'],
  });

  // Close the socket cleanly when the page/tab actually unloads so the server
  // marks the user offline immediately. With the WebSocket transport the
  // underlying TCP connection is closed right away, so the server's disconnect
  // handler fires without waiting for a ping timeout.
  if (typeof window !== 'undefined') {
    const cleanup = () => {
      if (socket) socket.disconnect();
    };
    window.addEventListener('pagehide', cleanup);
    window.addEventListener('beforeunload', cleanup);
  }

  return socket;
}

export function getSocket() {
  if (!socket) connectSocket();
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
