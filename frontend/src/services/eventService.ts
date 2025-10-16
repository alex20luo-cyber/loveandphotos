const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

export interface Event {
  id: string;
  client_id: string;
  talent_id: string;
  event_type: string;
  event_date: string;
  location: string;
  duration_hours: number;
  base_price: number;
  travel_fees: number;
  status: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  client_first_name?: string;
  client_last_name?: string;
  talent_first_name?: string;
  talent_last_name?: string;
}

export interface EventTemplate {
  id: string;
  name: string;
  event_type: string;
  duration_hours: number;
  base_price: number;
  includes: string[];
  addons: Array<{
    name: string;
    price: number;
  }>;
}

export interface CalendarEvents {
  [dateKey: string]: Event[];
}

export interface EventAnalytics {
  period: string;
  statistics: {
    total_events: number;
    confirmed_events: number;
    completed_events: number;
    cancelled_events: number;
    avg_event_value: number;
    total_revenue: number;
  };
  eventsByType: Array<{
    event_type: string;
    count: number;
    avg_price: number;
  }>;
  trends: Array<{
    month: string;
    event_count: number;
    monthly_revenue: number;
  }>;
}

export interface BulkUpdateRequest {
  eventIds: string[];
  updates: {
    status?: string;
    notes?: string;
    base_price?: number;
    travel_fees?: number;
  };
}

class EventService {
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
      throw new Error(error.message || 'Event request failed');
    }

    return response.json();
  }

  async getEvents(page: number = 1, limit: number = 10): Promise<{ events: Event[]; pagination: any }> {
    return this.request<{ events: Event[]; pagination: any }>(`/events?page=${page}&limit=${limit}`);
  }

  async getEventDetails(eventId: string): Promise<{ event: Event }> {
    return this.request<{ event: Event }>(`/events/${eventId}`);
  }

  async createEvent(eventData: Partial<Event>): Promise<{ success: boolean; event: Event }> {
    return this.request<{ success: boolean; event: Event }>('/events', {
      method: 'POST',
      body: JSON.stringify(eventData),
    });
  }

  async updateEvent(eventId: string, updates: Partial<Event>): Promise<{ success: boolean; event: Event }> {
    return this.request<{ success: boolean; event: Event }>(`/events/${eventId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async confirmEvent(eventId: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(`/events/${eventId}/confirm`, {
      method: 'POST',
    });
  }

  async getEventTemplates(): Promise<{ templates: EventTemplate[] }> {
    return this.request<{ templates: EventTemplate[] }>('/events/templates');
  }

  async createEventFromTemplate(data: {
    templateId: string;
    clientId: string;
    talentId: string;
    eventDate: string;
    location: string;
    customizations?: {
      addons?: string[];
      durationHours?: number;
    };
  }): Promise<{ success: boolean; event: Event; template: any }> {
    return this.request<{ success: boolean; event: Event; template: any }>('/events/from-template', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getCalendarEvents(month: number, year: number): Promise<{ calendarEvents: CalendarEvents }> {
    return this.request<{ calendarEvents: CalendarEvents }>(`/events/calendar?month=${month}&year=${year}`);
  }

  async getEventAnalytics(period: string = '30d'): Promise<EventAnalytics> {
    return this.request<EventAnalytics>(`/events/analytics?period=${period}`);
  }

  async bulkUpdateEvents(request: BulkUpdateRequest): Promise<{ success: boolean; updatedEvents: Event[]; updateCount: number }> {
    return this.request<{ success: boolean; updatedEvents: Event[]; updateCount: number }>('/events/bulk-update', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }
}

export default new EventService();
