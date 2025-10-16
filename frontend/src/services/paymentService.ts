const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

export interface PaymentIntent {
  success: boolean;
  payment: {
    id: string;
    amount: number;
    currency: string;
    status: string;
    stripe_payment_intent_id: string;
    created_at: string;
  };
  clientSecret: string;
  status: string;
}

export interface PaymentHistory {
  payments: Array<{
    id: string;
    amount: number;
    currency: string;
    status: string;
    event_type: string;
    event_date: string;
    location: string;
    first_name: string;
    last_name: string;
    created_at: string;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PaymentDetails {
  payment: {
    id: string;
    amount: number;
    currency: string;
    status: string;
    event_type: string;
    event_date: string;
    location: string;
    base_price: number;
    travel_fees: number;
    client_first_name: string;
    client_last_name: string;
    talent_first_name: string;
    talent_last_name: string;
    created_at: string;
    completed_at?: string;
  };
}

export interface RefundRequest {
  success: boolean;
  refund: {
    id: string;
    payment_id: string;
    amount: number;
    reason: string;
    status: string;
    created_at: string;
  };
}

export interface PaymentAnalytics {
  period: string;
  statistics: {
    total_payments: number;
    total_revenue: number;
    avg_payment: number;
    completed_payments: number;
    pending_payments: number;
    failed_payments: number;
  };
  trends: Array<{
    date: string;
    payment_count: number;
    daily_revenue: number;
  }>;
  topEventTypes: Array<{
    event_type: string;
    payment_count: number;
    total_revenue: number;
  }>;
}

class PaymentService {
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
      throw new Error(error.message || 'Payment request failed');
    }

    return response.json();
  }

  async createPaymentIntent(eventId: string, paymentMethodId: string): Promise<PaymentIntent> {
    return this.request<PaymentIntent>(`/payments/events/${eventId}/create-intent`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethodId }),
    });
  }

  async getPaymentHistory(page: number = 1, limit: number = 10): Promise<PaymentHistory> {
    return this.request<PaymentHistory>(`/payments/history?page=${page}&limit=${limit}`);
  }

  async getPaymentDetails(paymentId: string): Promise<PaymentDetails> {
    return this.request<PaymentDetails>(`/payments/${paymentId}`);
  }

  async requestRefund(paymentId: string, reason: string): Promise<RefundRequest> {
    return this.request<RefundRequest>(`/payments/${paymentId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  async getPaymentAnalytics(period: string = '30d'): Promise<PaymentAnalytics> {
    return this.request<PaymentAnalytics>(`/payments/admin/analytics?period=${period}`);
  }
}

export default new PaymentService();
