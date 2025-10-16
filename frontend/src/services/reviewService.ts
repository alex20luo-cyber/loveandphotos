const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

export interface Review {
  id: string;
  event_id: string;
  user_id: string;
  rating: number;
  comment?: string;
  categories?: {
    quality?: number;
    communication?: number;
    punctuality?: number;
    value?: number;
    overall?: number;
  };
  created_at: string;
  updated_at: string;
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
  event_type?: string;
  event_date?: string;
  talent_first_name?: string;
  talent_last_name?: string;
}

export interface ReviewSummary {
  average_rating: number;
  total_reviews: number;
  five_star: number;
  four_star: number;
  three_star: number;
  two_star: number;
  one_star: number;
}

export interface CreateReviewRequest {
  rating: number;
  comment?: string;
  categories?: {
    quality?: number;
    communication?: number;
    punctuality?: number;
    value?: number;
    overall?: number;
  };
}

export interface ReviewAnalytics {
  period: string;
  statistics: ReviewSummary;
  topTalents: Array<{
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
    average_rating: number;
    review_count: number;
  }>;
  trends: Array<{
    month: string;
    review_count: number;
    average_rating: number;
  }>;
}

class ReviewService {
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = localStorage.getItem('accessToken');
    
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Review request failed');
    }

    return response.json();
  }

  async createReview(eventId: string, reviewData: CreateReviewRequest): Promise<{ success: boolean; review: Review }> {
    return this.request<{ success: boolean; review: Review }>(`/reviews/events/${eventId}`, {
      method: 'POST',
      body: JSON.stringify(reviewData),
    });
  }

  async getEventReviews(eventId: string, page: number = 1, limit: number = 10): Promise<{ reviews: Review[]; pagination: any }> {
    return this.request<{ reviews: Review[]; pagination: any }>(`/reviews/events/${eventId}?page=${page}&limit=${limit}`);
  }

  async getTalentReviews(talentId: string, page: number = 1, limit: number = 10): Promise<{ reviews: Review[]; ratingSummary: ReviewSummary; pagination: any }> {
    return this.request<{ reviews: Review[]; ratingSummary: ReviewSummary; pagination: any }>(`/reviews/talents/${talentId}?page=${page}&limit=${limit}`);
  }

  async getUserReviews(page: number = 1, limit: number = 10): Promise<{ reviews: Review[]; pagination: any }> {
    return this.request<{ reviews: Review[]; pagination: any }>(`/reviews/my-reviews?page=${page}&limit=${limit}`);
  }

  async updateReview(reviewId: string, updates: Partial<CreateReviewRequest>): Promise<{ success: boolean; review: Review }> {
    return this.request<{ success: boolean; review: Review }>(`/reviews/${reviewId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteReview(reviewId: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(`/reviews/${reviewId}`, {
      method: 'DELETE',
    });
  }

  async getReviewAnalytics(period: string = '30d'): Promise<ReviewAnalytics> {
    return this.request<ReviewAnalytics>(`/reviews/admin/analytics?period=${period}`);
  }
}

export default new ReviewService();
