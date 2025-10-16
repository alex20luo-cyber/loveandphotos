import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Alert,
  CircularProgress,
  Grid,
} from '@mui/material';
import {
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Today as TodayIcon,
  Event as EventIcon,
  LocationOn as LocationIcon,
  AccessTime as TimeIcon,
} from '@mui/icons-material';
import eventService, { CalendarEvents, Event } from '../../services/eventService';

interface EventCalendarProps {
  onEventSelect?: (event: Event) => void;
}

const EventCalendar: React.FC<EventCalendarProps> = ({ onEventSelect }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvents>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedEvents, setSelectedEvents] = useState<Event[]>([]);

  useEffect(() => {
    fetchCalendarEvents();
  }, [currentDate]);

  const fetchCalendarEvents = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await eventService.getCalendarEvents(
        currentDate.getMonth() + 1,
        currentDate.getFullYear()
      );
      setCalendarEvents(data.calendarEvents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch calendar events');
    } finally {
      setLoading(false);
    }
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === 'prev') {
        newDate.setMonth(prev.getMonth() - 1);
      } else {
        newDate.setMonth(prev.getMonth() + 1);
      }
      return newDate;
    });
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    
    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    
    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(day);
    }
    
    return days;
  };

  const getEventColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'success';
      case 'pending':
        return 'warning';
      case 'completed':
        return 'info';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  const formatDateKey = (year: number, month: number, day: number) => {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const handleDateClick = (day: number) => {
    const dateKey = formatDateKey(currentDate.getFullYear(), currentDate.getMonth(), day);
    const events = calendarEvents[dateKey] || [];
    setSelectedDate(dateKey);
    setSelectedEvents(events);
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatCurrency = (amount: number) => {
    return `$${amount.toFixed(2)}`;
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const days = getDaysInMonth(currentDate);

  return (
    <Card>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h5">Event Calendar</Typography>
          <Box display="flex" alignItems="center" gap={1}>
            <IconButton onClick={() => navigateMonth('prev')}>
              <ChevronLeftIcon />
            </IconButton>
            <Typography variant="h6">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </Typography>
            <IconButton onClick={() => navigateMonth('next')}>
              <ChevronRightIcon />
            </IconButton>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {loading ? (
          <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
            <CircularProgress />
          </Box>
        ) : (
          <>
            {/* Calendar Header */}
            <Grid container sx={{ mb: 1 }}>
              {dayNames.map(day => (
                <Grid item xs key={day} sx={{ textAlign: 'center', py: 1 }}>
                  <Typography variant="subtitle2" color="text.secondary">
                    {day}
                  </Typography>
                </Grid>
              ))}
            </Grid>

            {/* Calendar Grid */}
            <Grid container spacing={0.5}>
              {days.map((day, index) => {
                if (day === null) {
                  return <Grid item xs key={index} sx={{ height: 80 }} />;
                }

                const dateKey = formatDateKey(currentDate.getFullYear(), currentDate.getMonth(), day);
                const dayEvents = calendarEvents[dateKey] || [];
                const isToday = new Date().toDateString() === new Date(currentDate.getFullYear(), currentDate.getMonth(), day).toDateString();

                return (
                  <Grid item xs key={day} sx={{ height: 80, position: 'relative' }}>
                    <Box
                      sx={{
                        height: '100%',
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1,
                        p: 0.5,
                        cursor: 'pointer',
                        backgroundColor: isToday ? 'primary.light' : 'background.paper',
                        color: isToday ? 'primary.contrastText' : 'text.primary',
                        '&:hover': {
                          backgroundColor: 'action.hover',
                        },
                      }}
                      onClick={() => handleDateClick(day)}
                    >
                      <Typography variant="body2" sx={{ fontWeight: isToday ? 'bold' : 'normal' }}>
                        {day}
                      </Typography>
                      {dayEvents.length > 0 && (
                        <Box sx={{ mt: 0.5 }}>
                          {dayEvents.slice(0, 2).map((event, eventIndex) => (
                            <Chip
                              key={eventIndex}
                              label={event.event_type}
                              size="small"
                              color={getEventColor(event.status) as any}
                              sx={{ 
                                fontSize: '0.65rem',
                                height: 16,
                                '& .MuiChip-label': { px: 0.5 }
                              }}
                            />
                          ))}
                          {dayEvents.length > 2 && (
                            <Typography variant="caption" sx={{ fontSize: '0.6rem' }}>
                              +{dayEvents.length - 2} more
                            </Typography>
                          )}
                        </Box>
                      )}
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
          </>
        )}

        {/* Event Details Dialog */}
        <Dialog open={selectedDate !== null} onClose={() => setSelectedDate(null)} maxWidth="md" fullWidth>
          <DialogTitle>
            Events for {selectedDate && new Date(selectedDate).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </DialogTitle>
          <DialogContent>
            {selectedEvents.length === 0 ? (
              <Typography color="text.secondary">
                No events scheduled for this date.
              </Typography>
            ) : (
              <List>
                {selectedEvents.map((event) => (
                  <ListItem key={event.id} divider>
                    <ListItemText
                      primary={
                        <Box display="flex" alignItems="center" gap={1}>
                          <EventIcon color="primary" />
                          <Typography variant="subtitle1">
                            {event.event_type}
                          </Typography>
                          <Chip
                            label={event.status}
                            size="small"
                            color={getEventColor(event.status) as any}
                          />
                        </Box>
                      }
                      secondary={
                        <Box>
                          <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                            <TimeIcon fontSize="small" color="action" />
                            <Typography variant="body2">
                              {formatTime(event.event_date)} • {event.duration_hours}h
                            </Typography>
                          </Box>
                          <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                            <LocationIcon fontSize="small" color="action" />
                            <Typography variant="body2">
                              {event.location}
                            </Typography>
                          </Box>
                          <Typography variant="body2" color="primary">
                            {formatCurrency(event.base_price + event.travel_fees)}
                          </Typography>
                          {event.notes && (
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                              {event.notes}
                            </Typography>
                          )}
                        </Box>
                      }
                    />
                    <ListItemSecondaryAction>
                      <Button
                        size="small"
                        onClick={() => {
                          if (onEventSelect) {
                            onEventSelect(event);
                          }
                        }}
                      >
                        View Details
                      </Button>
                    </ListItemSecondaryAction>
                  </ListItem>
                ))}
              </List>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSelectedDate(null)}>Close</Button>
          </DialogActions>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default EventCalendar;
