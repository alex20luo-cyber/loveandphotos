const express = require('express');
const router = express.Router();

const { authenticateToken } = require('../middleware/auth');
const { validateEventCreation, validateUUID, validatePagination } = require('../middleware/validation');
const {
  createEvent,
  getEvents,
  getEventDetails,
  updateEvent,
  confirmEvent,
  getEventTemplates,
  createEventFromTemplate,
  getCalendarEvents,
  getEventAnalytics,
  bulkUpdateEvents
} = require('../controllers/eventController');

// Get event templates
router.get('/templates', authenticateToken, getEventTemplates);

// Get calendar events
router.get('/calendar', authenticateToken, getCalendarEvents);

// Get event analytics
router.get('/analytics', authenticateToken, getEventAnalytics);

// Get user's events
router.get('/', 
  authenticateToken,
  validatePagination,
  getEvents
);

// Create new event
router.post('/', 
  authenticateToken,
  validateEventCreation,
  createEvent
);

// Create event from template
router.post('/from-template', 
  authenticateToken,
  createEventFromTemplate
);

// Bulk update events
router.post('/bulk-update',
  authenticateToken,
  bulkUpdateEvents
);

// Get event details
router.get('/:eventId', 
  authenticateToken,
  validateUUID('eventId'),
  getEventDetails
);

// Update event (with restrictions)
router.put('/:eventId', 
  authenticateToken,
  validateUUID('eventId'),
  updateEvent
);

// Confirm event booking
router.post('/:eventId/confirm', 
  authenticateToken,
  validateUUID('eventId'),
  confirmEvent
);

module.exports = router;
