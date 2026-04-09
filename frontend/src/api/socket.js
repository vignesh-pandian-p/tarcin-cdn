import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:5000'; 

let socket = null;

export const initiateSocketConnection = (token) => {
    if (socket) return socket;
    
    socket = io(SOCKET_URL, {
        auth: { token },
        transports: ['websocket', 'polling']
    });

    socket.on('connect', () => {
        console.log('Socket connected:', socket.id);
    });

    socket.on('disconnect', () => {
        console.log('Socket disconnected');
    });

    return socket;
};

export const disconnectSocket = () => {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
};

export const joinRoom = (roomId) => {
    if (socket && roomId) {
        socket.emit('join_workspace', roomId);
    }
};

export const leaveRoom = (roomId) => {
    if (socket && roomId) {
        socket.emit('leave_workspace', roomId);
    }
};

export const getSocket = () => socket;
