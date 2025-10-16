import React from 'react';
import { Box, Typography, Card, CardContent } from '@mui/material';

const EventsPage: React.FC = () => {
  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Events
      </Typography>
      
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Your Events
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Your events will be displayed here.
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
};

export default EventsPage;
