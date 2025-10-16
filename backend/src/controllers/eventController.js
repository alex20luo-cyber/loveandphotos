const { v4: uuidv4 } = require('uuid');
const { query, transaction } = require('../config/database');
const distanceService = require('../services/distanceService');
const { createNotification } = require('../services/notificationService');
const { sendEmail } = require('../services/emailService');

// Create a new event
const createEvent = async (req, res) => {
  try {
    const eventData = req.body;
    const clientId = req.user.id;

    // Validate wedding date (must be at least 10 days in the future)
    const weddingDate = new Date(eventData.weddingDate);
    const today = new Date();
    const minDate = new Date(today.getTime() + (10 * 24 * 60 * 60 * 1000)); // 10 days from now

    if (weddingDate < minDate) {
      return res.status(400).json({
        success: false,
        message: 'Invalid wedding date',
        errors: ['Wedding date must be at least 10 days in the future']
      });
    }

    // Format addresses for distance calculations
    const ceremonyAddress = distanceService.formatAddress(
      eventData.ceremonyAddress,
      eventData.ceremonyCity,
      eventData.ceremonyState,
      eventData.ceremonyZip
    );

    const receptionAddress = distanceService.formatAddress(
      eventData.receptionAddress,
      eventData.receptionCity,
      eventData.receptionState,
      eventData.receptionZip
    );

    // Validate addresses
    if (!distanceService.validateAddress(ceremonyAddress)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ceremony address',
        errors: ['Please provide a complete ceremony address']
      });
    }

    // Calculate fees
    let travelFee = 0;
    let mileageFee = 0;
    let feeCalculations = {};

    try {
      // For now, we'll calculate with empty service areas since talent isn't assigned yet
      // This will be recalculated when talent is assigned
      const mileageResult = await distanceService.calculateMileageFee(
        ceremonyAddress,
        receptionAddress
      );
      mileageFee = mileageResult.mileageFee;
      feeCalculations.mileage = mileageResult.feeCalculation;
    } catch (error) {
      console.error('❌ Fee calculation error:', error);
      // Continue without fees if calculation fails
    }

    const totalPrice = eventData.packagePrice + travelFee + mileageFee;

    // Create event in transaction
    const result = await transaction(async (client) => {
      const eventId = uuidv4();

      // Insert event
      const eventResult = await client.query(
        `INSERT INTO events (
          id, client_id, event_type, wedding_date, ceremony_time, reception_time,
          ceremony_venue_name, ceremony_address, ceremony_city, ceremony_state, ceremony_zip,
          reception_venue_name, reception_address, reception_city, reception_state, reception_zip,
          package_hours, package_price, travel_fee, mileage_fee, additional_fees, total_price,
          status, payment_status, questionnaire_data, shot_list, special_requests,
          contact_person_name, contact_person_phone, contact_person_email
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30
        ) RETURNING *`,
        [
          eventId, clientId, eventData.eventType, weddingDate, eventData.ceremonyTime, eventData.receptionTime,
          eventData.ceremonyVenueName, eventData.ceremonyAddress, eventData.ceremonyCity, eventData.ceremonyState, eventData.ceremonyZip,
          eventData.receptionVenueName, eventData.receptionAddress, eventData.receptionCity, eventData.receptionState, eventData.receptionZip,
          eventData.packageHours, eventData.packagePrice, travelFee, mileageFee, 0, totalPrice,
          'pending', 'pending', JSON.stringify(eventData.questionnaireData || {}), eventData.shotList || [], eventData.specialRequests,
          eventData.contactPersonName, eventData.contactPersonPhone, eventData.contactPersonEmail
        ]
      );

      // Log event creation
      await client.query(
        `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
         VALUES ($1, 'event_created', 'event', $2, $3, $4, $5)`,
        [clientId, eventId, JSON.stringify(eventData), req.ip, req.get('User-Agent')]
      );

      return eventResult.rows[0];
    });

    // Notify admins about new event
    await createNotification({
      userId: null, // Will be sent to all admins
      eventId: result.id,
      notificationType: 'new_event',
      title: 'New Event Created',
      message: `A new ${eventData.eventType} event has been created for ${weddingDate.toLocaleDateString()}`,
      metadata: {
        eventId: result.id,
        clientId,
        eventType: eventData.eventType,
        weddingDate: weddingDate.toISOString(),
        totalPrice
      }
    });

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: {
        event: {
          id: result.id,
          eventType: result.event_type,
          weddingDate: result.wedding_date,
          ceremonyVenue: result.ceremony_venue_name,
          receptionVenue: result.reception_venue_name,
          packageHours: result.package_hours,
          packagePrice: result.package_price,
          travelFee: result.travel_fee,
          mileageFee: result.mileage_fee,
          totalPrice: result.total_price,
          status: result.status,
          createdAt: result.created_at
        },
        feeCalculations
      }
    });

  } catch (error) {
    console.error('❌ Create event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create event',
      errors: ['Internal server error']
    });
  }
};

// Get user's events
const getEvents = async (req, res) => {
  try {
    const userId = req.user.id;
    const { status, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let queryText = `
      SELECT e.id, e.event_type, e.wedding_date, e.ceremony_time, e.reception_time,
             e.ceremony_venue_name, e.reception_venue_name, e.package_hours, e.package_price,
             e.travel_fee, e.mileage_fee, e.additional_fees, e.total_price, e.status, e.payment_status,
             e.created_at, e.confirmed_at, e.completed_at,
             c.first_name as client_first_name, c.last_name as client_last_name,
             t.first_name as talent_first_name, t.last_name as talent_last_name,
             t.profile_image_url as talent_profile_image
      FROM events e
      JOIN users c ON e.client_id = c.id
      LEFT JOIN users t ON e.talent_id = t.id
      WHERE e.client_id = $1
    `;
    const queryParams = [userId];
    let paramCount = 1;

    if (status) {
      queryText += ` AND e.status = $${++paramCount}`;
      queryParams.push(status);
    }

    if (dateFrom) {
      queryText += ` AND e.wedding_date >= $${++paramCount}`;
      queryParams.push(dateFrom);
    }

    if (dateTo) {
      queryText += ` AND e.wedding_date <= $${++paramCount}`;
      queryParams.push(dateTo);
    }

    queryText += ` ORDER BY e.wedding_date DESC LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    queryParams.push(limit, offset);

    const result = await query(queryText, queryParams);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM events e 
      WHERE e.client_id = $1
    `;
    const countParams = [userId];
    let countParamCount = 1;

    if (status) {
      countQuery += ` AND e.status = $${++countParamCount}`;
      countParams.push(status);
    }

    if (dateFrom) {
      countQuery += ` AND e.wedding_date >= $${++countParamCount}`;
      countParams.push(dateFrom);
    }

    if (dateTo) {
      countQuery += ` AND e.wedding_date <= $${++countParamCount}`;
      countParams.push(dateTo);
    }

    const countResult = await query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);

    res.json({
      success: true,
      message: 'Events retrieved successfully',
      data: {
        events: result.rows.map(event => ({
          id: event.id,
          eventType: event.event_type,
          weddingDate: event.wedding_date,
          ceremonyTime: event.ceremony_time,
          receptionTime: event.reception_time,
          ceremonyVenue: event.ceremony_venue_name,
          receptionVenue: event.reception_venue_name,
          packageHours: event.package_hours,
          packagePrice: event.package_price,
          travelFee: event.travel_fee,
          mileageFee: event.mileage_fee,
          additionalFees: event.additional_fees,
          totalPrice: event.total_price,
          status: event.status,
          paymentStatus: event.payment_status,
          createdAt: event.created_at,
          confirmedAt: event.confirmed_at,
          completedAt: event.completed_at,
          client: {
            firstName: event.client_first_name,
            lastName: event.client_last_name
          },
          talent: event.talent_first_name ? {
            firstName: event.talent_first_name,
            lastName: event.talent_last_name,
            profileImageUrl: event.talent_profile_image
          } : null
        })),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('❌ Get events error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve events',
      errors: ['Internal server error']
    });
  }
};

// Get event details
const getEventDetails = async (req, res) => {
  try {
    const { eventId } = req.params;
    const userId = req.user.id;

    const result = await query(
      `SELECT e.*, 
              c.first_name as client_first_name, c.last_name as client_last_name, c.email as client_email,
              t.first_name as talent_first_name, t.last_name as talent_last_name, t.email as talent_email,
              t.profile_image_url as talent_profile_image, tp.average_rating as talent_rating
      FROM events e
      JOIN users c ON e.client_id = c.id
      LEFT JOIN users t ON e.talent_id = t.id
      LEFT JOIN talent_profiles tp ON t.id = tp.user_id
      WHERE e.id = $1 AND (e.client_id = $2 OR e.talent_id = $2)
    `,
      [eventId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
        errors: ['Event does not exist or access denied']
      });
    }

    const event = result.rows[0];

    res.json({
      success: true,
      message: 'Event details retrieved successfully',
      data: {
        event: {
          id: event.id,
          eventType: event.event_type,
          weddingDate: event.wedding_date,
          ceremonyTime: event.ceremony_time,
          receptionTime: event.reception_time,
          ceremonyVenue: {
            name: event.ceremony_venue_name,
            address: event.ceremony_address,
            city: event.ceremony_city,
            state: event.ceremony_state,
            zip: event.ceremony_zip
          },
          receptionVenue: {
            name: event.reception_venue_name,
            address: event.reception_address,
            city: event.reception_city,
            state: event.reception_state,
            zip: event.reception_zip
          },
          package: {
            hours: event.package_hours,
            price: event.package_price
          },
          fees: {
            travel: event.travel_fee,
            mileage: event.mileage_fee,
            additional: event.additional_fees,
            total: event.total_price
          },
          status: event.status,
          paymentStatus: event.payment_status,
          questionnaireData: event.questionnaire_data,
          shotList: event.shot_list,
          specialRequests: event.special_requests,
          contactPerson: {
            name: event.contact_person_name,
            phone: event.contact_person_phone,
            email: event.contact_person_email
          },
          createdAt: event.created_at,
          confirmedAt: event.confirmed_at,
          completedAt: event.completed_at,
          client: {
            firstName: event.client_first_name,
            lastName: event.client_last_name,
            email: event.client_email
          },
          talent: event.talent_first_name ? {
            firstName: event.talent_first_name,
            lastName: event.talent_last_name,
            email: event.talent_email,
            profileImageUrl: event.talent_profile_image,
            rating: event.talent_rating
          } : null
        }
      }
    });

  } catch (error) {
    console.error('❌ Get event details error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve event details',
      errors: ['Internal server error']
    });
  }
};

// Update event (with restrictions)
const updateEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const updateData = req.body;
    const userId = req.user.id;

    // Check if user has access to this event
    const eventCheck = await query(
      'SELECT id, client_id, status FROM events WHERE id = $1 AND client_id = $2',
      [eventId, userId]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
        errors: ['You can only edit your own events']
      });
    }

    const event = eventCheck.rows[0];

    // Check if event can be edited (not confirmed or completed)
    if (event.status === 'confirmed' || event.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Event cannot be edited',
        errors: ['Event is already confirmed or completed']
      });
    }

    // Define allowed fields for editing
    const allowedFields = [
      'shot_list', 'special_requests', 'contact_person_name', 
      'contact_person_phone', 'contact_person_email'
    ];

    const updates = [];
    const values = [];
    let paramCount = 0;

    // Build update query with only allowed fields
    for (const [key, value] of Object.entries(updateData)) {
      if (allowedFields.includes(key)) {
        updates.push(`${key} = $${++paramCount}`);
        values.push(value);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update',
        errors: ['No editable fields provided']
      });
    }

    values.push(eventId);

    const result = await query(
      `UPDATE events SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $${++paramCount} 
       RETURNING *`,
      values
    );

    // Log the update
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, old_values, new_values, ip_address, user_agent)
       VALUES ($1, 'event_updated', 'event', $2, $3, $4, $5, $6)`,
      [userId, eventId, JSON.stringify({}), JSON.stringify(updateData), req.ip, req.get('User-Agent')]
    );

    res.json({
      success: true,
      message: 'Event updated successfully',
      data: {
        event: {
          id: result.rows[0].id,
          shotList: result.rows[0].shot_list,
          specialRequests: result.rows[0].special_requests,
          contactPerson: {
            name: result.rows[0].contact_person_name,
            phone: result.rows[0].contact_person_phone,
            email: result.rows[0].contact_person_email
          },
          updatedAt: result.rows[0].updated_at
        }
      }
    });

  } catch (error) {
    console.error('❌ Update event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update event',
      errors: ['Internal server error']
    });
  }
};

// Confirm event booking
const confirmEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const userId = req.user.id;

    // Check if user has access to this event
    const eventCheck = await query(
      'SELECT id, client_id, status, talent_id FROM events WHERE id = $1 AND client_id = $2',
      [eventId, userId]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
        errors: ['You can only confirm your own events']
      });
    }

    const event = eventCheck.rows[0];

    if (event.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Event cannot be confirmed',
        errors: [`Event is already ${event.status}`]
      });
    }

    // Update event status
    const result = await query(
      'UPDATE events SET status = $1, confirmed_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      ['confirmed', eventId]
    );

    // Log the confirmation
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
       VALUES ($1, 'event_confirmed', 'event', $2, $3, $4)`,
      [userId, eventId, req.ip, req.get('User-Agent')]
    );

    // Notify talent if assigned
    if (event.talent_id) {
      await createNotification({
        userId: event.talent_id,
        eventId: eventId,
        notificationType: 'event_confirmed',
        title: 'Event Confirmed',
        message: 'An event has been confirmed and you have been assigned as the photographer/videographer.',
        metadata: { eventId, clientId: userId }
      });
    }

    res.json({
      success: true,
      message: 'Event confirmed successfully',
      data: {
        event: {
          id: result.rows[0].id,
          status: result.rows[0].status,
          confirmedAt: result.rows[0].confirmed_at
        }
      }
    });

  } catch (error) {
    console.error('❌ Confirm event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to confirm event',
      errors: ['Internal server error']
    });
  }
};

// Get event templates
const getEventTemplates = async (req, res) => {
  try {
    const templates = [
      {
        id: 'wedding_basic',
        name: 'Wedding Basic',
        event_type: 'Wedding',
        duration_hours: 6,
        base_price: 1500,
        includes: ['Ceremony coverage', 'Reception coverage', 'Online gallery', '50 edited photos'],
        addons: [
          { name: 'Engagement Session', price: 300 },
          { name: 'Extra Hour', price: 200 },
          { name: 'Second Photographer', price: 800 },
          { name: 'Photo Book', price: 150 }
        ]
      },
      {
        id: 'wedding_premium',
        name: 'Wedding Premium',
        event_type: 'Wedding',
        duration_hours: 8,
        base_price: 2500,
        includes: ['Full day coverage', 'Online gallery', '100 edited photos', 'Engagement session'],
        addons: [
          { name: 'Extra Hour', price: 200 },
          { name: 'Second Photographer', price: 800 },
          { name: 'Photo Book', price: 150 },
          { name: 'Raw Photos', price: 500 }
        ]
      },
      {
        id: 'engagement_session',
        name: 'Engagement Session',
        event_type: 'Engagement',
        duration_hours: 2,
        base_price: 400,
        includes: ['2-hour session', 'Online gallery', '25 edited photos'],
        addons: [
          { name: 'Extra Hour', price: 150 },
          { name: 'Additional Location', price: 100 }
        ]
      },
      {
        id: 'portrait_session',
        name: 'Portrait Session',
        event_type: 'Portrait',
        duration_hours: 1,
        base_price: 200,
        includes: ['1-hour session', 'Online gallery', '15 edited photos'],
        addons: [
          { name: 'Extra Hour', price: 150 },
          { name: 'Multiple Outfits', price: 50 }
        ]
      }
    ];

    res.json({ templates });
  } catch (error) {
    console.error('Event templates error:', error);
    res.status(500).json({ error: 'Failed to fetch event templates' });
  }
};

// Create event from template
const createEventFromTemplate = async (req, res) => {
  try {
    const { templateId, clientId, talentId, eventDate, location, customizations = {} } = req.body;
    const userId = req.user.id;

    // Get template details
    const templates = [
      {
        id: 'wedding_basic',
        name: 'Wedding Basic',
        event_type: 'Wedding',
        duration_hours: 6,
        base_price: 1500,
        includes: ['Ceremony coverage', 'Reception coverage', 'Online gallery', '50 edited photos'],
        addons: [
          { name: 'Engagement Session', price: 300 },
          { name: 'Extra Hour', price: 200 },
          { name: 'Second Photographer', price: 800 },
          { name: 'Photo Book', price: 150 }
        ]
      },
      {
        id: 'wedding_premium',
        name: 'Wedding Premium',
        event_type: 'Wedding',
        duration_hours: 8,
        base_price: 2500,
        includes: ['Full day coverage', 'Online gallery', '100 edited photos', 'Engagement session'],
        addons: [
          { name: 'Extra Hour', price: 200 },
          { name: 'Second Photographer', price: 800 },
          { name: 'Photo Book', price: 150 },
          { name: 'Raw Photos', price: 500 }
        ]
      }
    ];

    const template = templates.find(t => t.id === templateId);
    if (!template) {
      return res.status(400).json({ error: 'Template not found' });
    }

    // Calculate pricing with customizations
    let basePrice = template.base_price;
    let totalAddonPrice = 0;
    let finalDuration = template.duration_hours;

    if (customizations.addons) {
      customizations.addons.forEach(addonId => {
        const addon = template.addons.find(a => a.name === addonId);
        if (addon) {
          totalAddonPrice += addon.price;
          if (addon.name === 'Extra Hour') {
            finalDuration += 1;
          }
        }
      });
    }

    if (customizations.durationHours) {
      const extraHours = customizations.durationHours - template.duration_hours;
      if (extraHours > 0) {
        const extraHourAddon = template.addons.find(a => a.name === 'Extra Hour');
        if (extraHourAddon) {
          totalAddonPrice += extraHourAddon.price * extraHours;
        }
      }
      finalDuration = customizations.durationHours;
    }

    const totalBasePrice = basePrice + totalAddonPrice;

    // Calculate travel fees
    let travelFees = 0;
    if (location) {
      try {
        const talentLocation = 'New York, NY'; // This would come from talent profile
        const distance = await getDistance(talentLocation, location);
        if (distance > 50) {
          travelFees = Math.round(distance * 0.5 * 2); // $0.50 per mile, round trip
        }
      } catch (error) {
        console.error('Travel fee calculation error:', error);
      }
    }

    // Create event
    const eventId = uuidv4();
    const eventQuery = `
      INSERT INTO events (id, client_id, talent_id, event_type, event_date, location, 
                         duration_hours, base_price, travel_fees, status, notes, 
                         created_by, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
      RETURNING *
    `;

    const eventResult = await query(eventQuery, [
      eventId,
      clientId,
      talentId,
      template.event_type,
      eventDate,
      location,
      finalDuration,
      totalBasePrice,
      travelFees,
      'pending',
      `Created from template: ${template.name}. Includes: ${template.includes.join(', ')}`,
      userId
    ]);

    const event = eventResult.rows[0];

    // Create notifications
    await createNotification({
      userId: clientId,
      type: 'event_created',
      title: 'New Event Created',
      message: `Your ${template.event_type} event has been created using the ${template.name} template`,
      metadata: { eventId, templateId }
    });

    await createNotification({
      userId: talentId,
      type: 'event_assigned',
      title: 'New Event Assignment',
      message: `You have been assigned to a ${template.event_type} event`,
      metadata: { eventId, templateId }
    });

    res.status(201).json({
      success: true,
      event,
      template: {
        ...template,
        finalPrice: totalBasePrice,
        travelFees,
        totalPrice: totalBasePrice + travelFees,
        finalDuration
      }
    });

  } catch (error) {
    console.error('Create event from template error:', error);
    res.status(500).json({ error: 'Failed to create event from template' });
  }
};

// Get calendar events for a user
const getCalendarEvents = async (req, res) => {
  try {
    const userId = req.user.id;
    const { month, year } = req.query;
    
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    const calendarQuery = `
      SELECT e.id, e.event_type, e.event_date, e.status, e.location,
             e.duration_hours, e.base_price, e.travel_fees,
             c.first_name as client_first_name, c.last_name as client_last_name,
             t.first_name as talent_first_name, t.last_name as talent_last_name
      FROM events e
      LEFT JOIN users c ON e.client_id = c.id
      LEFT JOIN users t ON e.talent_id = t.id
      WHERE (e.client_id = $1 OR e.talent_id = $1)
        AND e.event_date >= $2
        AND e.event_date <= $3
      ORDER BY e.event_date ASC
    `;

    const result = await query(calendarQuery, [userId, startDate, endDate]);

    // Group events by date
    const calendarEvents = {};
    result.rows.forEach(event => {
      const dateKey = event.event_date.toISOString().split('T')[0];
      if (!calendarEvents[dateKey]) {
        calendarEvents[dateKey] = [];
      }
      calendarEvents[dateKey].push(event);
    });

    res.json({ calendarEvents });

  } catch (error) {
    console.error('Calendar events error:', error);
    res.status(500).json({ error: 'Failed to fetch calendar events' });
  }
};

// Get event analytics for talent
const getEventAnalytics = async (req, res) => {
  try {
    const userId = req.user.id;
    const { period = '30d' } = req.query;
    
    // Calculate date range
    let dateFilter = '';
    const now = new Date();
    
    switch (period) {
      case '7d':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        dateFilter = `AND e.created_at >= '${weekAgo.toISOString()}'`;
        break;
      case '30d':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        dateFilter = `AND e.created_at >= '${monthAgo.toISOString()}'`;
        break;
      case '90d':
        const quarterAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        dateFilter = `AND e.created_at >= '${quarterAgo.toISOString()}'`;
        break;
    }

    // Get event statistics
    const statsQuery = `
      SELECT 
        COUNT(*) as total_events,
        COUNT(CASE WHEN status = 'confirmed' THEN 1 END) as confirmed_events,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_events,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_events,
        AVG(base_price + travel_fees) as avg_event_value,
        SUM(base_price + travel_fees) as total_revenue
      FROM events e
      WHERE e.talent_id = $1 ${dateFilter}
    `;

    // Get events by type
    const eventsByTypeQuery = `
      SELECT 
        event_type,
        COUNT(*) as count,
        AVG(base_price + travel_fees) as avg_price
      FROM events
      WHERE talent_id = $1 ${dateFilter}
      GROUP BY event_type
      ORDER BY count DESC
    `;

    // Get monthly trends
    const trendsQuery = `
      SELECT 
        DATE_TRUNC('month', event_date) as month,
        COUNT(*) as event_count,
        SUM(base_price + travel_fees) as monthly_revenue
      FROM events
      WHERE talent_id = $1 AND event_date >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', event_date)
      ORDER BY month DESC
    `;

    const [statsResult, eventsByTypeResult, trendsResult] = await Promise.all([
      query(statsQuery, [userId]),
      query(eventsByTypeQuery, [userId]),
      query(trendsQuery, [userId])
    ]);

    res.json({
      period,
      statistics: statsResult.rows[0],
      eventsByType: eventsByTypeResult.rows,
      trends: trendsResult.rows
    });

  } catch (error) {
    console.error('Event analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch event analytics' });
  }
};

// Bulk update events
const bulkUpdateEvents = async (req, res) => {
  try {
    const { eventIds, updates } = req.body;
    const userId = req.user.id;

    if (!Array.isArray(eventIds) || eventIds.length === 0) {
      return res.status(400).json({ error: 'Event IDs array is required' });
    }

    const validUpdates = ['status', 'notes', 'base_price', 'travel_fees'];
    const updateFields = Object.keys(updates).filter(field => validUpdates.includes(field));
    
    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No valid update fields provided' });
    }

    // Verify user has access to all events
    const accessQuery = `
      SELECT id FROM events 
      WHERE id = ANY($1) AND (client_id = $2 OR talent_id = $2)
    `;
    const accessResult = await query(accessQuery, [eventIds, userId]);
    
    if (accessResult.rows.length !== eventIds.length) {
      return res.status(403).json({ error: 'Access denied to one or more events' });
    }

    // Build update query
    const setClause = updateFields.map((field, index) => `${field} = $${index + 2}`).join(', ');
    const updateQuery = `
      UPDATE events 
      SET ${setClause}, updated_at = NOW()
      WHERE id = ANY($1)
      RETURNING *
    `;

    const updateValues = [eventIds, ...updateFields.map(field => updates[field])];
    const result = await query(updateQuery, updateValues);

    // Create notifications for updated events
    for (const event of result.rows) {
      await createNotification({
        userId: event.client_id,
        type: 'event_updated',
        title: 'Event Updated',
        message: `Your ${event.event_type} event has been updated`,
        metadata: { eventId: event.id, updates }
      });

      await createNotification({
        userId: event.talent_id,
        type: 'event_updated',
        title: 'Event Updated',
        message: `Event ${event.event_type} has been updated`,
        metadata: { eventId: event.id, updates }
      });
    }

    res.json({
      success: true,
      updatedEvents: result.rows,
      updateCount: result.rows.length
    });

  } catch (error) {
    console.error('Bulk update events error:', error);
    res.status(500).json({ error: 'Failed to bulk update events' });
  }
};

module.exports = {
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
};
