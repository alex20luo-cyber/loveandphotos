import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  joinEvent: (eventId: string) => void;
  leaveEvent: (eventId: string) => void;
  sendMessage: (data: MessageData) => void;
  onNewMessage: (callback: (message: any) => void) => void;
  onTyping: (callback: (data: any) => void) => void;
  onEventStatusChange: (callback: (data: any) => void) => void;
  onPaymentNotification: (callback: (data: any) => void) => void;
  onReviewNotification: (callback: (data: any) => void) => void;
  off: (event: string, callback?: Function) => void;
}

interface MessageData {
  eventId: string;
  recipientId: string;
  content: string;
  messageType: 'text' | 'image' | 'file' | 'system';
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

interface SocketProviderProps {
  children: ReactNode;
}

export const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (isAuthenticated && user) {
      const token = localStorage.getItem('accessToken');
      if (token) {
        const newSocket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:3000', {
          auth: {
            token,
          },
          transports: ['websocket', 'polling'],
        });

        newSocket.on('connect', () => {
          console.log('✅ Connected to server');
          setIsConnected(true);
        });

        newSocket.on('disconnect', () => {
          console.log('❌ Disconnected from server');
          setIsConnected(false);
        });

        newSocket.on('connect_error', (error) => {
          console.error('❌ Connection error:', error);
          setIsConnected(false);
        });

        setSocket(newSocket);

        return () => {
          newSocket.close();
        };
      }
    } else {
      if (socket) {
        socket.close();
        setSocket(null);
        setIsConnected(false);
      }
    }
  }, [isAuthenticated, user]);

  const joinEvent = (eventId: string) => {
    if (socket) {
      socket.emit('join_event', eventId);
    }
  };

  const leaveEvent = (eventId: string) => {
    if (socket) {
      socket.emit('leave_event', eventId);
    }
  };

  const sendMessage = (data: MessageData) => {
    if (socket) {
      socket.emit('send_message', data);
    }
  };

  const onNewMessage = (callback: (message: any) => void) => {
    if (socket) {
      socket.on('new_message', callback);
    }
  };

  const onTyping = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('user_typing', callback);
    }
  };

  const onEventStatusChange = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('event_status_changed', callback);
    }
  };

  const onPaymentNotification = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('payment_notification', callback);
    }
  };

  const onReviewNotification = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('review_notification', callback);
    }
  };

  const off = (event: string, callback?: Function) => {
    if (socket) {
      if (callback) {
        socket.off(event, callback);
      } else {
        socket.off(event);
      }
    }
  };

  const value: SocketContextType = {
    socket,
    isConnected,
    joinEvent,
    leaveEvent,
    sendMessage,
    onNewMessage,
    onTyping,
    onEventStatusChange,
    onPaymentNotification,
    onReviewNotification,
    off,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
