import api from './authService';

interface DashboardMetrics {
  users: {
    total_users: number;
    clients: number;
    photographers: number;
    videographers: number;
  };
  events: {
    total_events: number;
    pending_events: number;
    confirmed_events: number;
    completed_events: number;
  };
  blacklisted: {
    blacklisted_count: number;
  };
  messages: {
    messages_count: number;
  };
  reviews: {
    total_reviews: number;
    positive_reviews: number;
    negative_reviews: number;
    average_rating: number;
  };
  payments: {
    total_payments: number;
    total_revenue: number;
    total_tips: number;
  };
}

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  is_blacklisted: boolean;
  is_love_photos_choice: boolean;
  created_at: string;
  last_login: string;
  blacklist_reason?: string;
  average_rating?: number;
  total_reviews?: number;
  total_bookings?: number;
}

interface Event {
  id: string;
  event_type: string;
  wedding_date: string;
  status: string;
  total_price: number;
  client_first_name: string;
  client_last_name: string;
  talent_first_name?: string;
  talent_last_name?: string;
}

interface DashboardResponse {
  success: boolean;
  message: string;
  data: {
    metrics: DashboardMetrics;
    recentUsers: User[];
    recentEvents: Event[];
    flaggedAccounts: any[];
  };
}

interface UsersResponse {
  success: boolean;
  message: string;
  data: {
    users: User[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  };
}

interface BlacklistRequest {
  isBlacklisted: boolean;
  reason?: string;
}

interface LovePhotosChoiceRequest {
  isLovePhotosChoice: boolean;
}

interface AnnouncementRequest {
  title: string;
  message: string;
  targetRoles?: string[];
}

export const adminService = {
  async getDashboard(): Promise<DashboardResponse['data']> {
    try {
      const response = await api.get<DashboardResponse>('/admin/dashboard');

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to get dashboard data');
      }

      return response.data.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to get dashboard data');
    }
  },

  async getUsers(params?: {
    role?: string;
    isActive?: boolean;
    isBlacklisted?: boolean;
    search?: string;
    page?: number;
    limit?: number;
    sort?: string;
    order?: string;
  }): Promise<UsersResponse['data']> {
    try {
      const queryParams = new URLSearchParams();
      
      if (params?.role) queryParams.append('role', params.role);
      if (params?.isActive !== undefined) queryParams.append('isActive', params.isActive.toString());
      if (params?.isBlacklisted !== undefined) queryParams.append('isBlacklisted', params.isBlacklisted.toString());
      if (params?.search) queryParams.append('search', params.search);
      if (params?.page) queryParams.append('page', params.page.toString());
      if (params?.limit) queryParams.append('limit', params.limit.toString());
      if (params?.sort) queryParams.append('sort', params.sort);
      if (params?.order) queryParams.append('order', params.order);

      const response = await api.get<UsersResponse>(`/admin/users?${queryParams.toString()}`);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to get users');
      }

      return response.data.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to get users');
    }
  },

  async toggleBlacklist(userId: string, data: BlacklistRequest): Promise<void> {
    try {
      const response = await api.put(`/admin/users/${userId}/blacklist`, data);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to update user status');
      }
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to update user status');
    }
  },

  async toggleLovePhotosChoice(userId: string, data: LovePhotosChoiceRequest): Promise<void> {
    try {
      const response = await api.put(`/admin/users/${userId}/love-photos-choice`, data);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to update Love & Photos Choice status');
      }
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to update Love & Photos Choice status');
    }
  },

  async sendAnnouncement(data: AnnouncementRequest): Promise<void> {
    try {
      const response = await api.post('/admin/announcements', data);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to send announcement');
      }
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to send announcement');
    }
  },

  async getAnalytics(params?: {
    dateFrom?: string;
    dateTo?: string;
    metric?: string;
  }): Promise<any> {
    try {
      const queryParams = new URLSearchParams();
      
      if (params?.dateFrom) queryParams.append('dateFrom', params.dateFrom);
      if (params?.dateTo) queryParams.append('dateTo', params.dateTo);
      if (params?.metric) queryParams.append('metric', params.metric);

      const response = await api.get(`/admin/analytics?${queryParams.toString()}`);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to get analytics');
      }

      return response.data.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to get analytics');
    }
  },
};
