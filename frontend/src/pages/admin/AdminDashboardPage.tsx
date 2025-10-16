import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Avatar,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Person as PersonIcon,
  Event as EventIcon,
  Message as MessageIcon,
  Star as StarIcon,
  AttachMoney as MoneyIcon,
  Block as BlockIcon,
  CheckCircle as CheckIcon,
  Announcement as AnnouncementIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { adminService } from '../../services/adminService';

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

const AdminDashboardPage: React.FC = () => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentUsers, setRecentUsers] = useState<User[]>([]);
  const [recentEvents, setRecentEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dialog states
  const [blacklistDialog, setBlacklistDialog] = useState<{ open: boolean; user: User | null }>({
    open: false,
    user: null
  });
  const [announcementDialog, setAnnouncementDialog] = useState(false);
  const [blacklistReason, setBlacklistReason] = useState('');
  const [announcementData, setAnnouncementData] = useState({
    title: '',
    message: '',
    targetRoles: [] as string[]
  });

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const dashboardData = await adminService.getDashboard();
      
      setMetrics(dashboardData.metrics);
      setRecentUsers(dashboardData.recentUsers);
      setRecentEvents(dashboardData.recentEvents);
    } catch (error: any) {
      setError(error.message || 'Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBlacklistUser = async () => {
    if (!blacklistDialog.user) return;

    try {
      await adminService.toggleBlacklist(blacklistDialog.user.id, {
        isBlacklisted: !blacklistDialog.user.is_blacklisted,
        reason: blacklistReason
      });

      setBlacklistDialog({ open: false, user: null });
      setBlacklistReason('');
      loadDashboardData(); // Refresh data
    } catch (error: any) {
      setError(error.message || 'Failed to update user status');
    }
  };

  const handleToggleLovePhotosChoice = async (userId: string, currentStatus: boolean) => {
    try {
      await adminService.toggleLovePhotosChoice(userId, {
        isLovePhotosChoice: !currentStatus
      });
      loadDashboardData(); // Refresh data
    } catch (error: any) {
      setError(error.message || 'Failed to update Love & Photos Choice status');
    }
  };

  const handleSendAnnouncement = async () => {
    try {
      await adminService.sendAnnouncement(announcementData);
      setAnnouncementDialog(false);
      setAnnouncementData({ title: '', message: '', targetRoles: [] });
    } catch (error: any) {
      setError(error.message || 'Failed to send announcement');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'success';
      case 'pending': return 'warning';
      case 'completed': return 'info';
      case 'cancelled': return 'error';
      default: return 'default';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Admin Dashboard</Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<AnnouncementIcon />}
            onClick={() => setAnnouncementDialog(true)}
            sx={{ mr: 1 }}
          >
            Send Announcement
          </Button>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadDashboardData}
          >
            Refresh
          </Button>
        </Box>
      </Box>

      {/* Metrics Cards */}
      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <PersonIcon color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6">Total Users</Typography>
              </Box>
              <Typography variant="h4">{metrics?.users.total_users || 0}</Typography>
              <Typography variant="body2" color="text.secondary">
                {metrics?.users.clients || 0} clients, {metrics?.users.photographers || 0} photographers, {metrics?.users.videographers || 0} videographers
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <EventIcon color="secondary" sx={{ mr: 1 }} />
                <Typography variant="h6">Total Events</Typography>
              </Box>
              <Typography variant="h4">{metrics?.events.total_events || 0}</Typography>
              <Typography variant="body2" color="text.secondary">
                {metrics?.events.confirmed_events || 0} confirmed, {metrics?.events.pending_events || 0} pending
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <MoneyIcon color="success" sx={{ mr: 1 }} />
                <Typography variant="h6">Total Revenue</Typography>
              </Box>
              <Typography variant="h4">{formatCurrency(metrics?.payments.total_revenue || 0)}</Typography>
              <Typography variant="body2" color="text.secondary">
                {metrics?.payments.total_payments || 0} payments, {formatCurrency(metrics?.payments.total_tips || 0)} in tips
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <StarIcon color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">Average Rating</Typography>
              </Box>
              <Typography variant="h4">
                {metrics?.reviews.average_rating ? metrics.reviews.average_rating.toFixed(1) : 'N/A'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {metrics?.reviews.total_reviews || 0} reviews ({metrics?.reviews.positive_reviews || 0} positive)
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Recent Users Table */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>Recent Users</Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>User</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Joined</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {recentUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <Box display="flex" alignItems="center">
                        <Avatar sx={{ mr: 1, width: 32, height: 32 }}>
                          {user.first_name[0]}{user.last_name[0]}
                        </Avatar>
                        <Box>
                          <Typography variant="body2">
                            {user.first_name} {user.last_name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {user.email}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={user.role} 
                        size="small" 
                        color={user.role === 'client' ? 'primary' : 'secondary'}
                      />
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={1}>
                        {user.is_blacklisted && (
                          <Chip label="Blacklisted" size="small" color="error" />
                        )}
                        {user.is_love_photos_choice && (
                          <Chip label="Love & Photos Choice" size="small" color="success" />
                        )}
                        {!user.is_active && (
                          <Chip label="Inactive" size="small" color="default" />
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      {new Date(user.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={1}>
                        <IconButton
                          size="small"
                          onClick={() => setBlacklistDialog({ open: true, user })}
                          color={user.is_blacklisted ? 'success' : 'error'}
                        >
                          {user.is_blacklisted ? <CheckIcon /> : <BlockIcon />}
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => handleToggleLovePhotosChoice(user.id, user.is_love_photos_choice)}
                          color={user.is_love_photos_choice ? 'success' : 'default'}
                        >
                          <StarIcon />
                        </IconButton>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {/* Recent Events Table */}
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Recent Events</Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Event</TableCell>
                  <TableCell>Client</TableCell>
                  <TableCell>Talent</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Price</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {recentEvents.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>
                      <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                        {event.event_type}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {event.client_first_name} {event.client_last_name}
                    </TableCell>
                    <TableCell>
                      {event.talent_first_name ? 
                        `${event.talent_first_name} ${event.talent_last_name}` : 
                        'Unassigned'
                      }
                    </TableCell>
                    <TableCell>
                      {new Date(event.wedding_date).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={event.status} 
                        size="small" 
                        color={getStatusColor(event.status) as any}
                      />
                    </TableCell>
                    <TableCell>
                      {formatCurrency(event.total_price)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {/* Blacklist Dialog */}
      <Dialog open={blacklistDialog.open} onClose={() => setBlacklistDialog({ open: false, user: null })}>
        <DialogTitle>
          {blacklistDialog.user?.is_blacklisted ? 'Unblacklist User' : 'Blacklist User'}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" gutterBottom>
            User: {blacklistDialog.user?.first_name} {blacklistDialog.user?.last_name}
          </Typography>
          <TextField
            fullWidth
            label="Reason"
            multiline
            rows={3}
            value={blacklistReason}
            onChange={(e) => setBlacklistReason(e.target.value)}
            sx={{ mt: 2 }}
            helperText={blacklistDialog.user?.is_blacklisted ? 
              'User will be unblacklisted' : 
              'Provide a reason for blacklisting this user'
            }
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBlacklistDialog({ open: false, user: null })}>
            Cancel
          </Button>
          <Button 
            onClick={handleBlacklistUser}
            color={blacklistDialog.user?.is_blacklisted ? 'success' : 'error'}
            variant="contained"
          >
            {blacklistDialog.user?.is_blacklisted ? 'Unblacklist' : 'Blacklist'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Announcement Dialog */}
      <Dialog open={announcementDialog} onClose={() => setAnnouncementDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Send Site-wide Announcement</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Title"
            value={announcementData.title}
            onChange={(e) => setAnnouncementData({ ...announcementData, title: e.target.value })}
            sx={{ mb: 2, mt: 1 }}
          />
          <TextField
            fullWidth
            label="Message"
            multiline
            rows={4}
            value={announcementData.message}
            onChange={(e) => setAnnouncementData({ ...announcementData, message: e.target.value })}
            sx={{ mb: 2 }}
          />
          <FormControl fullWidth>
            <InputLabel>Target Roles (optional)</InputLabel>
            <Select
              multiple
              value={announcementData.targetRoles}
              onChange={(e) => setAnnouncementData({ 
                ...announcementData, 
                targetRoles: e.target.value as string[] 
              })}
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {(selected as string[]).map((value) => (
                    <Chip key={value} label={value} size="small" />
                  ))}
                </Box>
              )}
            >
              <MenuItem value="client">Clients</MenuItem>
              <MenuItem value="photographer">Photographers</MenuItem>
              <MenuItem value="videographer">Videographers</MenuItem>
            </Select>
          </FormControl>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
            Leave target roles empty to send to all users
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAnnouncementDialog(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSendAnnouncement}
            variant="contained"
            disabled={!announcementData.title || !announcementData.message}
          >
            Send Announcement
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default AdminDashboardPage;