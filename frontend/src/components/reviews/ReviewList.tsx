import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Avatar,
  Rating,
  Chip,
  Pagination,
  Alert,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Star as StarIcon,
} from '@mui/icons-material';
import reviewService, { Review, ReviewSummary } from '../../services/reviewService';

interface ReviewListProps {
  eventId?: string;
  talentId?: string;
  showUserActions?: boolean;
}

const ReviewList: React.FC<ReviewListProps> = ({
  eventId,
  talentId,
  showUserActions = false,
}) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [ratingSummary, setRatingSummary] = useState<ReviewSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  useEffect(() => {
    fetchReviews();
  }, [page, eventId, talentId]);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      setError(null);

      let result;
      if (eventId) {
        result = await reviewService.getEventReviews(eventId, page, 10);
      } else if (talentId) {
        result = await reviewService.getTalentReviews(talentId, page, 10);
        setRatingSummary(result.ratingSummary);
      } else {
        throw new Error('Either eventId or talentId must be provided');
      }

      setReviews(result.reviews);
      setTotalPages(result.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch reviews');
    } finally {
      setLoading(false);
    }
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, review: Review) => {
    setAnchorEl(event.currentTarget);
    setSelectedReview(review);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedReview(null);
  };

  const handleEdit = () => {
    if (selectedReview) {
      setEditRating(selectedReview.rating);
      setEditComment(selectedReview.comment || '');
      setEditDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleDelete = async () => {
    if (!selectedReview) return;

    try {
      await reviewService.deleteReview(selectedReview.id);
      fetchReviews(); // Refresh the list
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete review');
    }
    handleMenuClose();
  };

  const handleEditSubmit = async () => {
    if (!selectedReview) return;

    try {
      setEditLoading(true);
      await reviewService.updateReview(selectedReview.id, {
        rating: editRating,
        comment: editComment.trim() || undefined,
      });
      setEditDialogOpen(false);
      fetchReviews(); // Refresh the list
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update review');
    } finally {
      setEditLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    const first = firstName?.charAt(0) || '';
    const last = lastName?.charAt(0) || '';
    return (first + last).toUpperCase();
  };

  const renderRatingSummary = () => {
    if (!ratingSummary) return null;

    const { average_rating, total_reviews, five_star, four_star, three_star, two_star, one_star } = ratingSummary;

    return (
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Overall Rating
          </Typography>
          <Box display="flex" alignItems="center" gap={2} mb={2}>
            <Box display="flex" alignItems="center" gap={1}>
              <Typography variant="h3">{average_rating.toFixed(1)}</Typography>
              <Rating value={average_rating} readOnly precision={0.1} size="large" />
            </Box>
            <Typography variant="body2" color="text.secondary">
              Based on {total_reviews} review{total_reviews !== 1 ? 's' : ''}
            </Typography>
          </Box>

          {/* Rating Breakdown */}
          <Box>
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = [five_star, four_star, three_star, two_star, one_star][5 - stars];
              const percentage = total_reviews > 0 ? (count / total_reviews) * 100 : 0;
              
              return (
                <Box key={stars} display="flex" alignItems="center" gap={1} mb={0.5}>
                  <Typography variant="body2" sx={{ minWidth: 20 }}>
                    {stars}
                  </Typography>
                  <StarIcon fontSize="small" color="primary" />
                  <Box sx={{ flexGrow: 1, mx: 1 }}>
                    <Box
                      sx={{
                        height: 8,
                        backgroundColor: 'grey.300',
                        borderRadius: 1,
                        overflow: 'hidden',
                      }}
                    >
                      <Box
                        sx={{
                          height: '100%',
                          width: `${percentage}%`,
                          backgroundColor: 'primary.main',
                          borderRadius: 1,
                        }}
                      />
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ minWidth: 30 }}>
                    {count}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </CardContent>
      </Card>
    );
  };

  if (loading && reviews.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {ratingSummary && renderRatingSummary()}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {reviews.length === 0 ? (
        <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
          No reviews yet
        </Typography>
      ) : (
        <>
          {reviews.map((review) => (
            <Card key={review.id} sx={{ mb: 2 }}>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={1}>
                  <Box display="flex" alignItems="center" gap={2}>
                    <Avatar
                      src={review.avatar_url}
                      sx={{ width: 40, height: 40 }}
                    >
                      {getInitials(review.first_name, review.last_name)}
                    </Avatar>
                    <Box>
                      <Typography variant="subtitle1">
                        {review.first_name} {review.last_name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {formatDate(review.created_at)}
                      </Typography>
                    </Box>
                  </Box>
                  
                  {showUserActions && (
                    <IconButton
                      size="small"
                      onClick={(e) => handleMenuOpen(e, review)}
                    >
                      <MoreVertIcon />
                    </IconButton>
                  )}
                </Box>

                <Rating value={review.rating} readOnly size="small" sx={{ mb: 1 }} />

                {review.categories && (
                  <Box sx={{ mb: 2 }}>
                    {Object.entries(review.categories).map(([category, rating]) => (
                      <Chip
                        key={category}
                        label={`${category}: ${rating}/5`}
                        size="small"
                        sx={{ mr: 1, mb: 0.5 }}
                      />
                    ))}
                  </Box>
                )}

                {review.comment && (
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    {review.comment}
                  </Typography>
                )}

                {review.event_type && (
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                    Event: {review.event_type}
                    {review.event_date && ` • ${formatDate(review.event_date)}`}
                  </Typography>
                )}
              </CardContent>
            </Card>
          ))}

          {totalPages > 1 && (
            <Box display="flex" justifyContent="center" sx={{ mt: 3 }}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_, newPage) => setPage(newPage)}
              />
            </Box>
          )}
        </>
      )}

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleEdit}>
          <EditIcon fontSize="small" sx={{ mr: 1 }} />
          Edit
        </MenuItem>
        <MenuItem onClick={handleDelete}>
          <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
          Delete
        </MenuItem>
      </Menu>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Review</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" gutterBottom>
              Rating
            </Typography>
            <Rating
              value={editRating}
              onChange={(_, newValue) => setEditRating(newValue || 5)}
              size="large"
            />
          </Box>
          
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Comment"
            value={editComment}
            onChange={(e) => setEditComment(e.target.value)}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleEditSubmit}
            disabled={editLoading}
          >
            {editLoading ? <CircularProgress size={24} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ReviewList;
