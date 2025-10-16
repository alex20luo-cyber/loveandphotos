import api from './authService';

interface Notification {
  id: string;
  eventId?: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  metadata: Record<string, any>;
}

interface NotificationResponse {
  success: boolean;
  message: string;
  data: {
    notifications: Notification[];
  };
}

interface UnreadCountResponse {
  success: boolean;
  message: string;
  data: {
    unreadCount: number;
  };
}

export const notificationService = {
  async getNotifications(params?: {
    limit?: number;
    offset?: number;
    isRead?: boolean;
  }): Promise<NotificationResponse['data']> {
    try {
      const queryParams = new URLSearchParams();
      if (params?.limit) queryParams.append('limit', params.limit.toString());
      if (params?.offset) queryParams.append('offset', params.offset.toString());
      if (params?.isRead !== undefined) queryParams.append('isRead', params.isRead.toString());

      const response = await api.get<NotificationResponse>(
        `/notifications?${queryParams.toString()}`
      );

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to get notifications');
      }

      return response.data.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to get notifications');
    }
  },

  async markAsRead(notificationId: string): Promise<void> {
    try {
      const response = await api.put(`/notifications/${notificationId}/read`);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to mark notification as read');
      }
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to mark notification as read');
    }
  },

  async markAllAsRead(): Promise<void> {
    try {
      const response = await api.put('/notifications/read-all');

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to mark all notifications as read');
      }
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to mark all notifications as read');
    }
  },

  async getUnreadCount(): Promise<number> {
    try {
      const response = await api.get<UnreadCountResponse>('/notifications/unread-count');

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
