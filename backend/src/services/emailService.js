const nodemailer = require('nodemailer');

// Create email transporter
const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: process.env.SMTP_PORT == 465, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

// Email templates
const templates = {
  welcome: (data) => ({
    subject: 'Welcome to Love and Photos!',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Welcome to Love and Photos!</h2>
        <p>Hi ${data.firstName},</p>
        <p>Welcome to Love and Photos! We're excited to have you as a ${data.role} on our platform.</p>
        <p>Your account has been successfully created and you can now start using our services.</p>
        <p>If you have any questions, please don't hesitate to contact our support team.</p>
        <p>Best regards,<br>The Love and Photos Team</p>
      </div>
    `
  }),
  
  passwordReset: (data) => ({
    subject: 'Password Reset Request',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Password Reset Request</h2>
        <p>Hi ${data.firstName},</p>
        <p>You requested a password reset for your Love and Photos account.</p>
        <p>Click the link below to reset your password:</p>
        <a href="${data.resetLink}" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Reset Password</a>
        <p>This link will expire in 1 hour.</p>
        <p>If you didn't request this reset, please ignore this email.</p>
        <p>Best regards,<br>The Love and Photos Team</p>
      </div>
    `
  }),

  eventConfirmation: (data) => ({
    subject: 'Event Confirmation - Love and Photos',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Event Confirmed!</h2>
        <p>Hi ${data.clientName},</p>
        <p>Great news! Your ${data.eventType} event has been confirmed.</p>
        <p><strong>Event Details:</strong></p>
        <ul>
          <li>Date: ${data.weddingDate}</li>
          <li>Photographer: ${data.talentName}</li>
          <li>Package: ${data.packageHours} hours</li>
          <li>Total: $${data.totalPrice}</li>
        </ul>
        <p>You can view all details and communicate with your photographer through your portal.</p>
        <p>Best regards,<br>The Love and Photos Team</p>
      </div>
    `
  }),

  reviewRequest: (data) => ({
    subject: 'How was your experience? - Love and Photos',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">How was your experience?</h2>
        <p>Hi ${data.clientName},</p>
        <p>We hope you had an amazing ${data.eventType} experience!</p>
        <p>We'd love to hear about your experience with ${data.talentName}. Your feedback helps us maintain quality and helps other couples make informed decisions.</p>
        <a href="${data.reviewLink}" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Leave a Review</a>
        <p>Thank you for choosing Love and Photos!</p>
        <p>Best regards,<br>The Love and Photos Team</p>
      </div>
    `
  }),

  paymentConfirmation: (data) => ({
    subject: 'Payment Confirmation - Love and Photos',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Payment Confirmed</h2>
        <p>Hi ${data.clientName},</p>
        <p>Your payment has been successfully processed.</p>
        <p><strong>Payment Details:</strong></p>
        <ul>
          <li>Payment ID: ${data.paymentId}</li>
          <li>Amount: $${data.amount}</li>
          <li>Event: ${data.eventType}</li>
          <li>Event Date: ${data.eventDate}</li>
        </ul>
        <p>Thank you for your payment!</p>
        <p>Best regards,<br>The Love and Photos Team</p>
      </div>
    `
  }),

  accountBlacklisted: (data) => ({
    subject: 'Account Status Update - Love and Photos',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Account Status Update</h2>
        <p>Hi ${data.firstName},</p>
        <p>We are writing to inform you that your Love and Photos account has been flagged for review.</p>
        <p><strong>Reason:</strong> ${data.reason}</p>
        <p>If you believe this is an error or would like to discuss your account status, please contact our support team.</p>
        <p>Best regards,<br>The Love and Photos Team</p>
      </div>
    `
  }),

  announcement: (data) => ({
    subject: data.title,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">${data.title}</h2>
        <p>Hi ${data.firstName},</p>
        <p>${data.message}</p>
        <p>Best regards,<br>The Love and Photos Team</p>
      </div>
    `
  }),

    talentReachOutReminder: (data) => ({
      subject: 'Reminder: Contact Your Client',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Reminder: Contact Your Client</h2>
          <p>Hi ${data.firstName},</p>
          <p>This is a friendly reminder to reach out to your client for their upcoming ${data.eventType}.</p>
          <p><strong>Client:</strong> ${data.clientName}</p>
          <p><strong>Wedding Date:</strong> ${data.weddingDate}</p>
          <p>Please contact your client within 48 hours of event confirmation to introduce yourself and discuss details.</p>
          <p>This is reminder #${data.reminderCount}.</p>
          <p>Best regards,<br>The Love and Photos Team</p>
        </div>
      `
    }),

    reviewReceived: (data) => ({
      subject: 'New Review Received - Love and Photos',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">New Review Received!</h2>
          <p>Hi ${data.talentName},</p>
          <p>Great news! You've received a new ${data.rating}-star review from ${data.clientName}.</p>
          <p><strong>Event Details:</strong></p>
          <ul>
            <li><strong>Event Type:</strong> ${data.eventType}</li>
            <li><strong>Event Date:</strong> ${data.eventDate}</li>
            <li><strong>Rating:</strong> ${data.rating} out of 5 stars</li>
          </ul>
          ${data.comment ? `<p><strong>Review Comment:</strong></p><p style="background-color: #f5f5f5; padding: 15px; border-left: 4px solid #007bff;">"${data.comment}"</p>` : ''}
          <p>Keep up the excellent work! Your reviews help build trust with future clients.</p>
          <p>Best regards,<br>The Love and Photos Team</p>
        </div>
      `
    })
};

// Send email
const sendEmail = async ({ to, subject, html, template, data, text }) => {
  try {
    const transporter = createTransporter();

    let emailContent = {};

    if (template && templates[template]) {
      emailContent = templates[template](data);
    } else {
      emailContent = { subject, html };
    }

    const mailOptions = {
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to,
      subject: emailContent.subject,
      html: emailContent.html,
      text: text || emailContent.text
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Email sent successfully:', result.messageId);
    return result;

  } catch (error) {
    console.error('❌ Email sending failed:', error);
    throw error;
  }
};

// Send bulk emails
const sendBulkEmail = async (recipients, emailData) => {
  try {
    const transporter = createTransporter();
    const results = [];

    for (const recipient of recipients) {
      try {
        const mailOptions = {
          from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
          to: recipient.email,
          subject: emailData.subject,
          html: emailData.html,
          text: emailData.text
        };

        const result = await transporter.sendMail(mailOptions);
        results.push({ email: recipient.email, success: true, messageId: result.messageId });
      } catch (error) {
        results.push({ email: recipient.email, success: false, error: error.message });
      }
    }

    return results;
  } catch (error) {
    console.error('❌ Bulk email sending failed:', error);
    throw error;
  }
};

// Verify email configuration
const verifyEmailConfig = async () => {
  try {
    const transporter = createTransporter();
    await transporter.verify();
    console.log('✅ Email configuration verified');
    return true;
  } catch (error) {
    console.error('❌ Email configuration verification failed:', error);
    return false;
  }
};

module.exports = {
  sendEmail,
  sendBulkEmail,
  verifyEmailConfig,
  templates
};
