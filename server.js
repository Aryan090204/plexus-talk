const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Serve static files
app.use(express.static(path.join(__dirname)));

// Basic route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'updated_index.html'));
});

// Store active rooms and users
const rooms = new Map();

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Join room
    socket.on('join-room', (data) => {
        const { roomId, name } = data;
        console.log(`${name} (${socket.id}) joining room: ${roomId}`);

        // Leave any existing rooms
        socket.rooms.forEach(room => {
            if (room !== socket.id) {
                socket.leave(room);
            }
        });

        // Join the new room
        socket.join(roomId);
        socket.roomId = roomId;
        socket.userName = name;

        // Initialize room if it doesn't exist
        if (!rooms.has(roomId)) {
            rooms.set(roomId, new Set());
        }

        const room = rooms.get(roomId);
        room.add({
            id: socket.id,
            name: name
        });

        // Notify others in the room
        socket.to(roomId).emit('user-joined', {
            id: socket.id,
            name: name
        });

        console.log(`Room ${roomId} now has ${room.size} participants`);
    });

    // Handle WebRTC signaling
    socket.on('offer', (data) => {
        console.log('Relaying offer from', socket.id, 'to room', data.roomId);
        socket.to(data.roomId).emit('offer', {
            offer: data.offer,
            from: socket.id
        });
    });

    socket.on('answer', (data) => {
        console.log('Relaying answer from', socket.id, 'to room', data.roomId);
        socket.to(data.roomId).emit('answer', {
            answer: data.answer,
            from: socket.id
        });
    });

    socket.on('ice-candidate', (data) => {
        console.log('Relaying ICE candidate from', socket.id, 'to room', data.roomId);
        socket.to(data.roomId).emit('ice-candidate', {
            candidate: data.candidate,
            from: socket.id
        });
    });

    // Handle media controls
    socket.on('toggle-audio', (data) => {
        socket.to(data.roomId).emit('toggle-audio', {
            enabled: data.enabled,
            from: socket.id
        });
    });

    socket.on('toggle-video', (data) => {
        socket.to(data.roomId).emit('toggle-video', {
            enabled: data.enabled,
            from: socket.id
        });
    });

    // Handle chat messages
    socket.on('chat-message', (data) => {
        const message = {
            id: Date.now(),
            text: data.text,
            sender: socket.userName || 'Anonymous',
            timestamp: new Date().toISOString()
        };

        io.to(data.roomId).emit('chat-message', message);
    });

    // Leave room
    socket.on('leave-room', (data) => {
        handleUserLeave(socket);
    });

    // Handle disconnection
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        handleUserLeave(socket);
    });

    function handleUserLeave(socket) {
        if (socket.roomId) {
            const room = rooms.get(socket.roomId);
            if (room) {
                // Remove user from room
                for (let user of room) {
                    if (user.id === socket.id) {
                        room.delete(user);
                        break;
                    }
                }

                // Notify others
                socket.to(socket.roomId).emit('user-left', {
                    id: socket.id,
                    name: socket.userName
                });

                console.log(`${socket.userName || 'User'} left room ${socket.roomId}`);

                // Clean up empty rooms
                if (room.size === 0) {
                    rooms.delete(socket.roomId);
                    console.log(`Room ${socket.roomId} deleted`);
                }
            }
        }
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`✅ PlexusTalk WebRTC Server running on port ${PORT}`);
    console.log(`🌐 Open http://localhost:${PORT} in your browser`);
    console.log(`📹 WebRTC signaling server ready`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Server shutting down...');
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
});
