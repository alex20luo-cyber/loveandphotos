import React, { useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Button,
  TextField,
  Rating,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Grid,
  Divider,
} from '@mui/material';
import { Star as StarIcon } from '@mui/icons-material';
import reviewService, { CreateReviewRequest } from '../../services/reviewService';

interface ReviewFormProps {
  eventId: string;
  eventType: string;
  eventDate: string;
  talentName: string;
  onSubmit: (review: any) => void;
  onCancel: () => void;
}

const ReviewForm: React.FC<ReviewFormProps> = ({
  eventId,
  eventType,
  eventDate,
  talentName,
  onSubmit,
  onCancel,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [categories, setCategories] = useState({
    quality: 5,
    communication: 5,
    punctuality: 5,
    value: 5,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    try {
      setLoading(true);
      setError(null);

      const reviewData: CreateReviewRequest = {
        rating,
        comment: comment.trim() || undefined,
        categories: {
          quality: categories.quality,
          communication: categories.communication,
          punctuality: categories.punctuality,
          value: categories.value,
        },
      };

      const result = await reviewService.createReview(eventId, reviewData);
      onSubmit(result.review);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review');
    } finally {
      setLoading(false);
    }
  };

  const categoryLabels = {
    quality: 'Photo Quality',
    communication: 'Communication',
    punctuality: 'Punctuality',
    value: 'Value for Money',
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h5" gutterBottom>
          Write a Review
        </Typography>

        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle1" gutterBottom>
            Event: {eventType}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Date: {new Date(eventDate).toLocaleDateString()}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Photographer: {talentName}
          </Typography>
        </Box>

        <Divider sx={{ my: 2 }} />

        {/* Overall Rating */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle1" gutterBottom>
            Overall Rating *
          </Typography>
          <Box display="flex" alignItems="center" gap={1}>
            <Rating
              value={rating}
              onChange={(_, newValue) => setRating(newValue || 5)}
              size="large"
              icon={<StarIcon fontSize="inherit" />}
            />
            <Typography variant="body1" color="text.secondary">
              {rating} out of 5 stars
            </Typography>
          </Box>
        </Box>

        {/* Category Ratings */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle1" gutterBottom>
            Rate Individual Aspects
          </Typography>
          <Grid container spacing={2}>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <Grid item xs={12} sm={6} key={key}>
                <Box>
                  <Typography variant="body2" gutterBottom>
                    {label}
                  </Typography>
                  <Rating
                    value={categories[key as keyof typeof categories]}
                    onChange={(_, newValue) =>
                      setCategories(prev => ({
                        ...prev,
                        [key]: newValue || 5,
                      }))
                    }
                    size="small"
                  />
                </Box>
              </Grid>
            ))}
          </Grid>
        </Box>

        {/* Comment */}
        <Box sx={{ mb: 3 }}>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Share your experience (optional)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell others about your experience with this photographer..."
            helperText={`${comment.length}/1000 characters`}
            inputProps={{ maxLength: 1000 }}
          />
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box display="flex" gap={2} justifyContent="flex-end">
          <Button variant="outlined" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={loading || rating === 0}
            startIcon={loading ? <CircularProgress size={20} /> : undefined}
          >
            {loading ? 'Submitting...' : 'Submit Review'}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
};

export default ReviewForm;
