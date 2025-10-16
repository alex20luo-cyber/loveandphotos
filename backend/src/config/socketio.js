const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { getSession } = require('./redis');

let io;

const setupSocketIO = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
      methods: ['GET', 'POST'],
      credentials: true
    },
    transports: ['websocket', 'polling']
  });

  // Authentication middleware for Socket.IO
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
      
      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`✅ User ${socket.userId} connected via Socket.IO`);

    // Join user to their personal room
    socket.join(`user:${socket.userId}`);

    // Join event-specific rooms for chat
    socket.on('join_event', (eventId) => {
      socket.join(`event:${eventId}`);
      console.log(`User ${socket.userId} joined event room: ${eventId}`);
    });

    // Leave event room
    socket.on('leave_event', (eventId) => {
      socket.leave(`event:${eventId}`);
      console.log(`User ${socket.userId} left event room: ${eventId}`);
    });

    // Handle new message
    socket.on('send_message', async (data) => {
      try {
        const { eventId, recipientId, content, messageType } = data;
        
        // Emit to event room
        socket.to(`event:${eventId}`).emit('new_message', {
          id: data.id,
          eventId,
          senderId: socket.userId,
          recipientId,
          content,
          messageType,
          timestamp: new Date().toISOString()
        });

        // Emit to recipient's personal room
        socket.to(`user:${recipientId}`).emit('message_notification', {
          eventId,
          senderId: socket.userId,
          content: content.substring(0, 100) + (content.length > 100 ? '...' : ''),
          timestamp: new Date().toISOString()
        });

      } catch (error) {
        console.error('❌ Socket message error:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle typing indicators
    socket.on('typing_start', (data) => {
      socket.to(`event:${data.eventId}`).emit('user_typing', {
        userId: socket.userId,
        eventId: data.eventId,
        isTyping: true
      });
    });

    socket.on('typing_stop', (data) => {
      socket.to(`event:${data.eventId}`).emit('user_typing', {
        userId: socket.userId,
        eventId: data.eventId,
        isTyping: false
      });
    });

    // Handle event status updates
    socket.on('event_status_update', (data) => {
      socket.to(`event:${data.eventId}`).emit('event_status_changed', {
        eventId: data.eventId,
        status: data.status,
        timestamp: new Date().toISOString()
      });
    });

    // Handle payment notifications
    socket.on('payment_update', (data) => {
      socket.to(`user:${data.userId}`).emit('payment_notification', {
        eventId: data.eventId,
        paymentId: data.paymentId,
        status: data.status,
        amount: data.amount,
        timestamp: new Date().toISOString()
      });
    });

    // Handle review notifications
    socket.on('review_submitted', (data) => {
      socket.to(`user:${data.talentId}`).emit('review_notification', {
        eventId: data.eventId,
        clientId: data.clientId,
        rating: data.rating,
        timestamp: new Date().toISOString()
      });
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`❌ User ${socket.userId} disconnected from Socket.IO`);
    });
  });

  return io;
};

// Helper functions to emit events from other parts of the application
const emitToUser = (userId, event, data) => {
  if (io) {
    io.to(`user:${userId}`).emit(event, data);
  }
};

const emitToEvent = (eventId, event, data) => {
  if (io) {
    io.to(`event:${eventId}`).emit(event, data);
  }
};

const emitToRole = (role, event, data) => {
  if (io) {
    io.emit(event, { ...data, targetRole: role });
  }
};

const emitToAll = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

module.exports = {
  setupSocketIO,
  emitToUser,
  emitToEvent,
  emitToRole,
  emitToAll
};
