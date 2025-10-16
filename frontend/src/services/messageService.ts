import api from './authService';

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

interface MessageResponse {
  success: boolean;
  message: string;
  data: {
    messages: Message[];
  };
}

interface SendMessageData {
  content: string;
  messageType: 'text' | 'image' | 'file' | 'system';
  recipientId?: string;
}

interface SendMessageResponse {
  success: boolean;
  message: string;
  data: {
    message: Message;
  };
}

interface UnreadCountResponse {
  success: boolean;
  message: string;
  data: {
    unreadCount: number;
  };
}

export const messageService = {
  async getMessages(eventId: string, params?: {
    limit?: number;
    offset?: number;
    before?: string;
  }): Promise<MessageResponse['data']> {
    try {
      const queryParams = new URLSearchParams();
      if (params?.limit) queryParams.append('limit', params.limit.toString());
      if (params?.offset) queryParams.append('offset', params.offset.toString());
      if (params?.before) queryParams.append('before', params.before);

      const response = await api.get<MessageResponse>(
        `/messages/events/${eventId}?${queryParams.toString()}`
      );

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to get messages');
      }

      return response.data.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to get messages');
    }
  },

  async sendMessage(eventId: string, messageData: SendMessageData): Promise<SendMessageResponse['data']> {
    try {
      const response = await api.post<SendMessageResponse>(
        `/messages/events/${eventId}`,
        messageData
      );

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to send message');
      }

      return response.data.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to send message');
    }
  },

  async uploadAttachment(eventId: string, file: File, content?: string): Promise<SendMessageResponse['data']> {
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (content) formData.append('content', content);

      const response = await api.post<SendMessageResponse>(
        `/messages/events/${eventId}/upload`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to upload attachment');
      }

      return response.data.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to upload attachment');
    }
  },

  async markAsRead(messageId: string): Promise<void> {
    try {
      const response = await api.put(`/messages/${messageId}/read`);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to mark message as read');
      }
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to mark message as read');
    }
  },

  async getUnreadCount(): Promise<number> {
    try {
      const response = await api.get<UnreadCountResponse>('/messages/unread-count');

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to get unread count');
      }

      return response.data.data.unreadCount;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to get unread count');
    }
  },
};
