const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const { createNotification } = require('../services/notificationService');
const { sendEmail } = require('../services/emailService');

// Record talent reach-out
const recordReachOut = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { contactMethod, contactTimestamp } = req.body;
    const talentId = req.user.id;

    // Verify the talent is assigned to this event
    const eventCheck = await query(
      'SELECT id, client_id, talent_id, status FROM events WHERE id = $1 AND talent_id = $2',
      [eventId, talentId]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
        errors: ['You are not assigned to this event']
      });
    }

    const event = eventCheck.rows[0];

    // Check if reach-out already exists
    const existingReachOut = await query(
      'SELECT id FROM talent_reach_outs WHERE event_id = $1 AND talent_id = $2',
      [eventId, talentId]
    );

    if (existingReachOut.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Reach-out already recorded',
        errors: ['A reach-out has already been recorded for this event']
      });
    }

    // Record the reach-out
    const reachOutId = uuidv4();
    const result = await query(
      `INSERT INTO talent_reach_outs (
        id, event_id, talent_id, client_id, contact_method, contact_timestamp, status
      ) VALUES ($1, $2, $3, $4, $5, $6, 'completed')
      RETURNING *`,
      [reachOutId, eventId, talentId, event.client_id, contactMethod, contactTimestamp || new Date()]
    );

    // Notify client about the reach-out
    await createNotification({
      userId: event.client_id,
      eventId: eventId,
      notificationType: 'talent_reached_out',
      title: 'Photographer Contacted You',
      message: `Your assigned photographer has reached out to you via ${contactMethod}`,
      metadata: {
        talentId,
        contactMethod,
        contactTimestamp: result.rows[0].contact_timestamp
      }
    });

    // Log the action
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
       VALUES ($1, 'talent_reach_out_recorded', 'talent_reach_out', $2, $3, $4, $5)`,
      [talentId, reachOutId, JSON.stringify({ contactMethod, contactTimestamp }), req.ip, req.get('User-Agent')]
    );

    res.status(201).json({
      success: true,
      message: 'Reach-out recorded successfully',
      data: {
        reachOut: {
          id: result.rows[0].id,
          eventId: result.rows[0].event_id,
          talentId: result.rows[0].talent_id,
          clientId: result.rows[0].client_id,
          contactMethod: result.rows[0].contact_method,
          contactTimestamp: result.rows[0].contact_timestamp,
          status: result.rows[0].status,
          createdAt: result.rows[0].created_at
        }
      }
    });

  } catch (error) {
    console.error('❌ Record reach-out error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to record reach-out',
      errors: ['Internal server error']
    });
  }
};

// Get reach-out status for an event
const getReachOutStatus = async (req, res) => {
  try {
    const { eventId } = req.params;
    const userId = req.user.id;

    // Verify user has access to this event
    const eventCheck = await query(
      'SELECT id, client_id, talent_id FROM events WHERE id = $1 AND (client_id = $2 OR talent_id = $2)',
      [eventId, userId]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
        errors: ['You do not have access to this event']
      });
    }

    const event = eventCheck.rows[0];

    // Get reach-out information
    const result = await query(
      `SELECT tro.*, 
              talent.first_name as talent_first_name, talent.last_name as talent_last_name,
              client.first_name as client_first_name, client.last_name as client_last_name
      FROM talent_reach_outs tro
      LEFT JOIN users talent ON tro.talent_id = talent.id
      LEFT JOIN users client ON tro.client_id = client.id
      WHERE tro.event_id = $1`,
      [eventId]
    );

    const reachOut = result.rows[0];

    res.json({
      success: true,
      message: 'Reach-out status retrieved successfully',
      data: {
        hasReachedOut: !!reachOut,
        reachOut: reachOut ? {
          id: reachOut.id,
          eventId: reachOut.event_id,
          talentId: reachOut.talent_id,
          clientId: reachOut.client_id,
          contactMethod: reachOut.contact_method,
          contactTimestamp: reachOut.contact_timestamp,
          status: reachOut.status,
          reminderSentCount: reachOut.reminder_sent_count,
          lastReminderSent: reachOut.last_reminder_sent,
          createdAt: reachOut.created_at,
          talent: {
            firstName: reachOut.talent_first_name,
            lastName: reachOut.talent_last_name
          },
          client: {
            firstName: reachOut.client_first_name,
            lastName: reachOut.client_last_name
          }
        } : null
      }
    });

  } catch (error) {
    console.error('❌ Get reach-out status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve reach-out status',
      errors: ['Internal server error']
    });
  }
};

// Get pending reach-outs (admin only)
const getPendingReachOuts = async (req, res) => {
  try {
    const { daysOverdue = 3, limit = 50, offset = 0 } = req.query;

    // Get events where talent hasn't reached out within specified days
    const result = await query(
      `SELECT e.id as event_id, e.wedding_date, e.event_type, e.status,
              talent.id as talent_id, talent.first_name as talent_first_name, talent.last_name as talent_last_name, talent.email as talent_email,
              client.id as client_id, client.first_name as client_first_name, client.last_name as client_last_name,
              tro.id as reach_out_id, tro.reminder_sent_count, tro.last_reminder_sent
      FROM events e
      JOIN users talent ON e.talent_id = talent.id
      JOIN users client ON e.client_id = client.id
      LEFT JOIN talent_reach_outs tro ON e.id = tro.event_id
      WHERE e.status = 'confirmed' 
        AND e.talent_id IS NOT NULL
        AND tro.id IS NULL
        AND e.confirmed_at <= CURRENT_TIMESTAMP - INTERVAL '${daysOverdue} days'
      ORDER BY e.confirmed_at ASC
      LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({
      success: true,
      message: 'Pending reach-outs retrieved successfully',
      data: {
        pendingReachOuts: result.rows.map(row => ({
          eventId: row.event_id,
          weddingDate: row.wedding_date,
          eventType: row.event_type,
          status: row.status,
          daysOverdue: Math.ceil((new Date() - new Date(row.confirmed_at)) / (1000 * 60 * 60 * 24)),
          talent: {
            id: row.talent_id,
            firstName: row.talent_first_name,
            lastName: row.talent_last_name,
            email: row.talent_email
          },
          client: {
            id: row.client_id,
            firstName: row.client_first_name,
            lastName: row.client_last_name
          },
          reminderSentCount: row.reminder_sent_count || 0,
          lastReminderSent: row.last_reminder_sent
        }))
      }
    });

  } catch (error) {
    console.error('❌ Get pending reach-outs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve pending reach-outs',
      errors: ['Internal server error']
    });
  }
};

// Send reminder to talent
const sendReminder = async (req, res) => {
  try {
    const { eventId, talentId } = req.params;

    // Get event and talent information
    const eventResult = await query(
      `SELECT e.*, talent.first_name as talent_first_name, talent.last_name as talent_last_name, talent.email as talent_email,
              client.first_name as client_first_name, client.last_name as client_last_name
      FROM events e
      JOIN users talent ON e.talent_id = talent.id
      JOIN users client ON e.client_id = client.id
      WHERE e.id = $1 AND e.talent_id = $2`,
      [eventId, talentId]
    );

    if (eventResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event or talent not found',
        errors: ['Event does not exist or talent is not assigned']
      });
    }

    const event = eventResult.rows[0];

    // Check if reach-out already exists
    const reachOutCheck = await query(
      'SELECT id, reminder_sent_count FROM talent_reach_outs WHERE event_id = $1 AND talent_id = $2',
      [eventId, talentId]
    );

    if (reachOutCheck.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Reach-out already recorded',
        errors: ['Talent has already reached out to the client']
      });
    }

    // Get or create reach-out record
    let reachOutId = uuidv4();
    if (reachOutCheck.rows.length === 0) {
      await query(
        `INSERT INTO talent_reach_outs (
          id, event_id, talent_id, client_id, contact_method, status, reminder_sent_count
        ) VALUES ($1, $2, $3, $4, 'pending', 'pending', 0)`,
        [reachOutId, eventId, talentId, event.client_id]
      );
    } else {
      reachOutId = reachOutCheck.rows[0].id;
    }

    // Update reminder count
    const reminderCount = (reachOutCheck.rows[0]?.reminder_sent_count || 0) + 1;
    await query(
      'UPDATE talent_reach_outs SET reminder_sent_count = $1, last_reminder_sent = CURRENT_TIMESTAMP WHERE id = $2',
      [reminderCount, reachOutId]
    );

    // Send email reminder to talent
    try {
      await sendEmail({
        to: event.talent_email,
        template: 'talent_reach_out_reminder',
        data: {
          firstName: event.talent_first_name,
          clientName: `${event.client_first_name} ${event.client_last_name}`,
          weddingDate: new Date(event.wedding_date).toLocaleDateString(),
          eventType: event.event_type,
          reminderCount
        }
      });
    } catch (emailError) {
      console.error('❌ Failed to send reminder email:', emailError);
    }

    // Create notification for talent
    await createNotification({
      userId: talentId,
      eventId: eventId,
      notificationType: 'reach_out_reminder',
      title: 'Reminder: Contact Your Client',
      message: `Please reach out to ${event.client_first_name} ${event.client_last_name} for their ${event.event_type} on ${new Date(event.wedding_date).toLocaleDateString()}`,
      metadata: {
        eventId,
        clientId: event.client_id,
        reminderCount
      }
    });

    // Log the reminder
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
       VALUES ($1, 'talent_reach_out_reminder_sent', 'talent_reach_out', $2, $3, $4, $5)`,
      [req.user.id, reachOutId, JSON.stringify({ reminderCount, talentId }), req.ip, req.get('User-Agent')]
    );

    res.json({
      success: true,
      message: 'Reminder sent successfully',
      data: {
        reminderCount,
        talentId,
        eventId
      }
    });

  } catch (error) {
    console.error('❌ Send reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send reminder',
      errors: ['Internal server error']
    });
  }
};

// Get reach-out compliance report
const getComplianceReport = async (req, res) => {
  try {
    const { dateFrom, dateTo, talentId } = req.query;

    let queryText = `
      SELECT 
        talent.id as talent_id,
        talent.first_name as talent_first_name,
        talent.last_name as talent_last_name,
        talent.email as talent_email,
        COUNT(e.id) as total_events,
        COUNT(tro.id) as events_reached_out,
        COUNT(CASE WHEN tro.contact_timestamp <= e.confirmed_at + INTERVAL '48 hours' THEN 1 END) as timely_reach_outs,
        AVG(EXTRACT(EPOCH FROM (tro.contact_timestamp - e.confirmed_at))/3600) as avg_hours_to_reach_out
      FROM events e
      JOIN users talent ON e.talent_id = talent.id
      LEFT JOIN talent_reach_outs tro ON e.id = tro.event_id
      WHERE e.status = 'confirmed' AND e.talent_id IS NOT NULL
    `;
    const queryParams = [];
    let paramCount = 0;

    if (dateFrom) {
      queryText += ` AND e.confirmed_at >= $${++paramCount}`;
      queryParams.push(dateFrom);
    }

    if (dateTo) {
      queryText += ` AND e.confirmed_at <= $${++paramCount}`;
      queryParams.push(dateTo);
    }

    if (talentId) {
      queryText += ` AND talent.id = $${++paramCount}`;
      queryParams.push(talentId);
    }

    queryText += `
      GROUP BY talent.id, talent.first_name, talent.last_name, talent.email
      ORDER BY (COUNT(tro.id)::float / COUNT(e.id)) DESC
    `;

    const result = await query(queryText, queryParams);

    const complianceData = result.rows.map(row => ({
      talentId: row.talent_id,
      talentName: `${row.talent_first_name} ${row.talent_last_name}`,
      talentEmail: row.talent_email,
      totalEvents: parseInt(row.total_events),
      eventsReachedOut: parseInt(row.events_reached_out),
      timelyReachOuts: parseInt(row.timely_reach_outs),
      complianceRate: row.total_events > 0 ? (row.events_reached_out / row.total_events * 100).toFixed(1) : '0',
      timelyRate: row.events_reached_out > 0 ? (row.timely_reach_outs / row.events_reached_out * 100).toFixed(1) : '0',
      avgHoursToReachOut: row.avg_hours_to_reach_out ? Math.round(row.avg_hours_to_reach_out) : null
    }));

    res.json({
      success: true,
      message: 'Compliance report retrieved successfully',
      data: {
        complianceReport: complianceData,
        summary: {
          totalTalents: complianceData.length,
          averageComplianceRate: complianceData.length > 0 ? 
            (complianceData.reduce((sum, talent) => sum + parseFloat(talent.complianceRate), 0) / complianceData.length).toFixed(1) : '0',
          totalEvents: complianceData.reduce((sum, talent) => sum + talent.totalEvents, 0),
          totalReachOuts: complianceData.reduce((sum, talent) => sum + talent.eventsReachedOut, 0)
        }
      }
    });

  } catch (error) {
    console.error('❌ Get compliance report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve compliance report',
      errors: ['Internal server error']
    });
  }
};

module.exports = {
  recordReachOut,
  getReachOutStatus,
  getPendingReachOuts,
  sendReminder,
  getComplianceReport
};
