import React from 'react';
import { Box, Typography, Card, CardContent } from '@mui/material';
import { useParams } from 'react-router-dom';

const EventDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Event Details
      </Typography>
      
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Event ID: {id}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Event details will be displayed here.
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
};

export default EventDetailPage;
