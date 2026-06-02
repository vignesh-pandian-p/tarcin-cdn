import { io } from 'socket.io-client';

let socket;

export const initiateSocketConnection = (token) => {
  const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || '/'; 
  
  socket = io(socketUrl, {
    auth: { token },
    transports: ['polling', 'websocket'],
  });
  
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
  }
};

export const joinRoom = (roomName) => {
  if (socket) {
    socket.emit('join_workspace', roomName);
  }
};

export const leaveRoom = (roomName) => {
  if (socket) {
    socket.emit('leave_workspace', roomName);
  }
};