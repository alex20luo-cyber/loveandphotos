import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  IconButton,
  Divider,
  Chip,
  CircularProgress,
} from '@mui/material';
import {
  Send as SendIcon,
  AttachFile as AttachIcon,
  EmojiEmotions as EmojiIcon,
} from '@mui/icons-material';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { messageService } from '../../services/messageService';

interface Message {
  id: string;
  eventId: string;
  senderId: string;
  recipientId: string;
  messageType: 'text' | 'image' | 'file' | 'system';
  content: string;
  attachmentUrl?: string;
  attachmentFilename?: string;
  attachmentSize?: number;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  sender: {
    firstName: string;
    lastName: string;
    profileImageUrl?: string;
  };
}

interface ChatWindowProps {
  eventId: string;
  otherUser: {
    id: string;
    firstName: string;
    lastName: string;
    profileImageUrl?: string;
  };
}

const ChatWindow: React.FC<ChatWindowProps> = ({ eventId, otherUser }) => {
  const { user } = useAuth();
  const { socket, isConnected, joinEvent, leaveEvent, sendMessage, onNewMessage, off } = useSocket();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load messages when component mounts
  useEffect(() => {
    loadMessages();
  }, [eventId]);

  // Join event room for real-time messages
  useEffect(() => {
    if (isConnected && eventId) {
      joinEvent(eventId);
      
      // Listen for new messages
      const handleNewMessage = (message: Message) => {
        setMessages(prev => [...prev, message]);
        scrollToBottom();
      };

      onNewMessage(handleNewMessage);

      return () => {
        leaveEvent(eventId);
        off('new_message', handleNewMessage);
      };
    }
  }, [isConnected, eventId, joinEvent, leaveEvent, onNewMessage, off]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadMessages = async () => {
    try {
      setIsLoading(true);
      const response = await messageService.getMessages(eventId);
      setMessages(response.messages);
    } catch (error) {
      console.error('Failed to load messages:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || isSending) return;

    try {
      setIsSending(true);
      
      const messageData = {
        eventId,
        recipientId: otherUser.id,
        content: newMessage.trim(),
        messageType: 'text' as const
      };

      // Send via Socket.IO
      sendMessage(messageData);

      // Also send via API for persistence
      await messageService.sendMessage(eventId, messageData);

      setNewMessage('');
    } catch (error) {
      console.error('Failed to send message:', error);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString();
    }
  };

  const renderMessage = (message: Message, index: number) => {
    const isOwn = message.senderId === user?.id;
    const showDate = index === 0 || 
      formatDate(message.createdAt) !== formatDate(messages[index - 1].createdAt);

    return (
      <React.Fragment key={message.id}>
        {showDate && (
          <Box display="flex" justifyContent="center" my={1}>
            <Chip 
              label={formatDate(message.createdAt)} 
              size="small" 
              variant="outlined" 
            />
          </Box>
        )}
        
        <ListItem
          sx={{
            flexDirection: isOwn ? 'row-reverse' : 'row',
            alignItems: 'flex-start',
            py: 1
          }}
        >
          {!isOwn && (
            <ListItemAvatar>
              <Avatar 
                src={message.sender.profileImageUrl}
                alt={`${message.sender.firstName} ${message.sender.lastName}`}
              >
                {message.sender.firstName[0]}{message.sender.lastName[0]}
              </Avatar>
            </ListItemAvatar>
          )}
          
          <ListItemText
            sx={{
              ml: isOwn ? 0 : 1,
              mr: isOwn ? 1 : 0,
              '& .MuiListItemText-primary': {
                display: 'flex',
                flexDirection: 'column',
                alignItems: isOwn ? 'flex-end' : 'flex-start'
              }
            }}
            primary={
              <Paper
                elevation={1}
                sx={{
                  p: 2,
                  maxWidth: '70%',
                  backgroundColor: isOwn ? 'primary.main' : 'grey.100',
                  color: isOwn ? 'primary.contrastText' : 'text.primary',
                  borderRadius: isOwn ? '18px 18px 4px 18px' : '18px 18px 18px 4px'
                }}
              >
                <Typography variant="body1" sx={{ wordBreak: 'break-word' }}>
                  {message.content}
                </Typography>
              </Paper>
            }
            secondary={
              <Box sx={{ mt: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  {formatTime(message.createdAt)}
                </Typography>
                {isOwn && (
                  <Typography variant="caption" color={message.isRead ? 'success.main' : 'text.secondary'}>
                    {message.isRead ? '✓✓' : '✓'}
                  </Typography>
                )}
              </Box>
            }
          />
        </ListItem>
      </React.Fragment>
    );
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Paper elevation={2} sx={{ height: '600px', display: 'flex', flexDirection: 'column' }}>
      {/* Chat Header */}
      <Box p={2} borderBottom="1px solid" borderColor="divider">
        <Box display="flex" alignItems="center" gap={2}>
          <Avatar src={otherUser.profileImageUrl}>
            {otherUser.firstName[0]}{otherUser.lastName[0]}
          </Avatar>
          <Box>
            <Typography variant="h6">
              {otherUser.firstName} {otherUser.lastName}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {isConnected ? 'Online' : 'Connecting...'}
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Messages List */}
      <Box flex={1} overflow="auto" p={1}>
        <List>
          {messages.map((message, index) => renderMessage(message, index))}
          <div ref={messagesEndRef} />
        </List>
      </Box>

      <Divider />

      {/* Message Input */}
      <Box p={2}>
        <Box display="flex" gap={1} alignItems="flex-end">
          <IconButton size="small">
            <AttachIcon />
          </IconButton>
          
          <TextField
            fullWidth
            multiline
            maxRows={4}
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={isSending || !isConnected}
            variant="outlined"
            size="small"
          />
          
          <IconButton size="small">
            <EmojiIcon />
          </IconButton>
          
          <IconButton 
            onClick={handleSendMessage}
            disabled={!newMessage.trim() || isSending || !isConnected}
            color="primary"
          >
            <SendIcon />
          </IconButton>
        </Box>
      </Box>
    </Paper>
  );
};

export default ChatWindow;
