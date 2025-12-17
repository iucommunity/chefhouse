// Email service for sending verification and magic link emails
import nodemailer from 'nodemailer';
import type {Transporter} from 'nodemailer';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

class EmailService {
  private transporter: Transporter | null = null;
  private initialized: boolean = false;

  // Empty constructor - no initialization at module load time
  constructor() {
    // Do nothing - initialization happens lazily when sendEmail is called
  }

  private initializeTransporter(): void {
    // Lazy initialization - only initialize when actually needed
    if (this.initialized) {
      return;
    }

    this.initialized = true;

    // Initialize email transporter if credentials are provided
    // In Firebase Functions, use functions.config() or environment variables
    const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpSecure = process.env.SMTP_SECURE === 'true';

    if (smtpUser && smtpPass) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure, // true for port 465, false for other ports
        auth: {
          user: smtpUser,
          pass: smtpPass, // For Gmail, use App Password
        },
      });
      console.log('✅ Email service configured - emails will be sent to inbox');
    } else {
      console.warn('⚠️ SMTP environment variables not configured. Emails will be logged to console.');
    }
  }

  private async sendEmail(options: EmailOptions): Promise<void> {
    // Initialize transporter when actually sending (lazy initialization)
    this.initializeTransporter();

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: `ChefHouse <${process.env.SMTP_USER}>`,
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text || options.html.replace(/<[^>]*>/g, ''), // Strip HTML for text version
        });
        console.log(`✅ Email sent successfully to ${options.to}`);
      } catch (error: any) {
        console.error(`❌ Failed to send email to ${options.to}:`, error.message);
        // Fallback to console logging on error
        this.logEmailToConsole(options);
      }
    } else {
      this.logEmailToConsole(options);
    }
  }

  private logEmailToConsole(options: EmailOptions): void {
    console.log('\n' + '='.repeat(80));
    console.log(`📧 EMAIL (Development Mode - To: ${options.to})`);
    console.log('='.repeat(80));
    console.log(`Subject: ${options.subject}`);
    console.log('\nHTML Content:');
    console.log(options.html);
    console.log('\n' + '='.repeat(80));
    console.log('⚠️  To send real emails, configure SMTP in functions/.env');
    console.log('='.repeat(80) + '\n');
  }

  async sendVerificationEmail(
    email: string,
    token: string,
    userId: string
  ): Promise<void> {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const verificationUrl = `${frontendUrl}/auth/verify-email?token=${token}`;

    const emailContent: EmailOptions = {
      to: email,
      subject: 'Verify your ChefHouse account',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #8B2635;">Welcome to ChefHouse</h1>
          <p>Click the link below to verify your email address:</p>
          <a href="${verificationUrl}" style="display: inline-block; padding: 12px 24px; background-color: #8B2635; color: white; text-decoration: none; border-radius: 8px; margin: 20px 0;">
            Verify Email
          </a>
          <p>Or copy and paste this link into your browser:</p>
          <p style="color: #666; word-break: break-all;">${verificationUrl}</p>
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            This link will expire in 24 hours.
          </p>
        </div>
      `,
      text: `Verify your ChefHouse account: ${verificationUrl}`,
    };

    await this.sendEmail(emailContent);
  }

  async sendMagicLink(
    email: string,
    token: string,
    userId: string
  ): Promise<void> {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const magicLinkUrl = `${frontendUrl}/auth/magic-link?token=${token}`;

    const emailContent: EmailOptions = {
      to: email,
      subject: 'Your ChefHouse secure login link',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #8B2635;">Welcome back to ChefHouse</h1>
          <p>Click the link below to sign in securely:</p>
          <a href="${magicLinkUrl}" style="display: inline-block; padding: 12px 24px; background-color: #8B2635; color: white; text-decoration: none; border-radius: 8px; margin: 20px 0;">
            Sign In
          </a>
          <p>Or copy and paste this link into your browser:</p>
          <p style="color: #666; word-break: break-all;">${magicLinkUrl}</p>
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            This link will expire in 15 minutes. If you didn't request this, you can safely ignore it.
          </p>
        </div>
      `,
      text: `Sign in to ChefHouse: ${magicLinkUrl}`,
    };

    await this.sendEmail(emailContent);
  }

  // Notification email templates
  private formatDate(timestamp: any): string {
    if (!timestamp) return 'TBD';
    const date = timestamp.seconds 
      ? new Date(timestamp.seconds * 1000)
      : timestamp instanceof Date 
        ? timestamp 
        : new Date(timestamp);
    return date.toLocaleString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short'
    });
  }

  private formatLocation(locationType: string, address?: any): string {
    if (locationType === 'restaurant' && address) {
      return `${address.street || ''} ${address.city}, ${address.state || ''} ${address.zipCode || ''}`.trim();
    }
    if (locationType === 'private_venue') return 'Private Venue (details provided after booking)';
    if (locationType === 'outdoor') return 'Outdoor Location (details provided after booking)';
    if (locationType === 'chef_provided') return 'Chef-Provided Location (details provided after booking)';
    return 'Location details to be confirmed';
  }

  // For Fans
  async sendPaymentConfirmation(
    email: string,
    sessionTitle: string,
    sessionDate: any,
    chefName: string,
    locationType: string,
    address: any,
    totalAmount: number,
    currency: string
  ): Promise<void> {
    const formattedDate = this.formatDate(sessionDate);
    const location = this.formatLocation(locationType, address);

    const emailContent: EmailOptions = {
      to: email,
      subject: `Payment Confirmed: ${sessionTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #8B2635; margin-bottom: 10px;">Payment Confirmed</h1>
          <p style="font-size: 16px; color: #333; margin-bottom: 30px;">Your payment has been successfully processed.</p>
          
          <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #8B2635; margin-top: 0;">${sessionTitle}</h2>
            <p style="margin: 8px 0;"><strong>Chef:</strong> ${chefName}</p>
            <p style="margin: 8px 0;"><strong>Date & Time:</strong> ${formattedDate}</p>
            <p style="margin: 8px 0;"><strong>Location:</strong> ${location}</p>
            <p style="margin: 8px 0;"><strong>Amount Paid:</strong> ${currency} ${totalAmount.toFixed(2)}</p>
          </div>

          <p style="color: #666; font-size: 14px;">You'll receive reminder emails 24 hours and 2 hours before your session.</p>
          <p style="color: #666; font-size: 14px; margin-top: 10px;">We're excited to have you join us!</p>
        </div>
      `,
      text: `Payment Confirmed: ${sessionTitle}\n\nChef: ${chefName}\nDate: ${formattedDate}\nLocation: ${location}\nAmount: ${currency} ${totalAmount.toFixed(2)}`,
    };

    await this.sendEmail(emailContent);
  }

  async sendSessionReminder(
    email: string,
    sessionTitle: string,
    sessionDate: any,
    chefName: string,
    locationType: string,
    address: any,
    hoursUntil: number
  ): Promise<void> {
    const formattedDate = this.formatDate(sessionDate);
    const location = this.formatLocation(locationType, address);
    const timeText = hoursUntil === 24 ? '24 hours' : '2 hours';

    const emailContent: EmailOptions = {
      to: email,
      subject: `Reminder: ${sessionTitle} in ${timeText}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #8B2635; margin-bottom: 10px;">Session Reminder</h1>
          <p style="font-size: 16px; color: #333; margin-bottom: 30px;">Your session is coming up in ${timeText}!</p>
          
          <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #8B2635; margin-top: 0;">${sessionTitle}</h2>
            <p style="margin: 8px 0;"><strong>Chef:</strong> ${chefName}</p>
            <p style="margin: 8px 0;"><strong>Date & Time:</strong> ${formattedDate}</p>
            <p style="margin: 8px 0;"><strong>Location:</strong> ${location}</p>
          </div>

          <p style="color: #333; font-size: 14px; margin-top: 20px;">We look forward to seeing you there!</p>
        </div>
      `,
      text: `Reminder: ${sessionTitle} in ${timeText}\n\nChef: ${chefName}\nDate: ${formattedDate}\nLocation: ${location}`,
    };

    await this.sendEmail(emailContent);
  }

  async sendSessionCanceled(
    email: string,
    sessionTitle: string,
    sessionDate: any,
    chefName: string,
    refundAmount?: number,
    currency?: string
  ): Promise<void> {
    const formattedDate = this.formatDate(sessionDate);
    const refundText = refundAmount && currency 
      ? `<p style="margin: 8px 0;"><strong>Refund Amount:</strong> ${currency} ${refundAmount.toFixed(2)}</p><p style="color: #666; font-size: 14px; margin-top: 10px;">Your refund will be processed within 5-10 business days.</p>`
      : '';

    const emailContent: EmailOptions = {
      to: email,
      subject: `Session Canceled: ${sessionTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #8B2635; margin-bottom: 10px;">Session Canceled</h1>
          <p style="font-size: 16px; color: #333; margin-bottom: 30px;">We're sorry to inform you that the following session has been canceled.</p>
          
          <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #8B2635; margin-top: 0;">${sessionTitle}</h2>
            <p style="margin: 8px 0;"><strong>Chef:</strong> ${chefName}</p>
            <p style="margin: 8px 0;"><strong>Date & Time:</strong> ${formattedDate}</p>
            ${refundText}
          </div>

          <p style="color: #666; font-size: 14px;">We apologize for any inconvenience. Please check out other available sessions on ChefHouse.</p>
        </div>
      `,
      text: `Session Canceled: ${sessionTitle}\n\nChef: ${chefName}\nDate: ${formattedDate}${refundAmount && currency ? `\nRefund: ${currency} ${refundAmount.toFixed(2)}` : ''}`,
    };

    await this.sendEmail(emailContent);
  }

  async sendSessionCompleted(
    email: string,
    sessionTitle: string,
    chefName: string
  ): Promise<void> {
    const emailContent: EmailOptions = {
      to: email,
      subject: `Thank you for joining: ${sessionTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #8B2635; margin-bottom: 10px;">Thank You!</h1>
          <p style="font-size: 16px; color: #333; margin-bottom: 30px;">We hope you enjoyed your session with ${chefName}.</p>
          
          <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #8B2635; margin-top: 0;">${sessionTitle}</h2>
            <p style="margin: 8px 0;"><strong>Chef:</strong> ${chefName}</p>
          </div>

          <p style="color: #333; font-size: 14px; margin-top: 20px;">We'd love to hear about your experience. Check out more sessions and share your feedback!</p>
        </div>
      `,
      text: `Thank you for joining: ${sessionTitle}\n\nChef: ${chefName}\n\nWe hope you enjoyed your session!`,
    };

    await this.sendEmail(emailContent);
  }

  // For Chefs
  async sendNewAttendeeNotification(
    email: string,
    sessionTitle: string,
    attendeeName: string,
    sessionDate: any,
    totalAmount: number,
    currency: string
  ): Promise<void> {
    const formattedDate = this.formatDate(sessionDate);

    const emailContent: EmailOptions = {
      to: email,
      subject: `New Attendee: ${sessionTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #8B2635; margin-bottom: 10px;">New Attendee Joined</h1>
          <p style="font-size: 16px; color: #333; margin-bottom: 30px;">Someone has joined and paid for your session.</p>
          
          <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #8B2635; margin-top: 0;">${sessionTitle}</h2>
            <p style="margin: 8px 0;"><strong>Attendee:</strong> ${attendeeName}</p>
            <p style="margin: 8px 0;"><strong>Date & Time:</strong> ${formattedDate}</p>
            <p style="margin: 8px 0;"><strong>Payment Received:</strong> ${currency} ${totalAmount.toFixed(2)}</p>
          </div>

          <p style="color: #666; font-size: 14px;">You'll receive a reminder 24 hours before the session starts.</p>
        </div>
      `,
      text: `New Attendee: ${sessionTitle}\n\nAttendee: ${attendeeName}\nDate: ${formattedDate}\nPayment: ${currency} ${totalAmount.toFixed(2)}`,
    };

    await this.sendEmail(emailContent);
  }

  async sendSessionApproaching(
    email: string,
    sessionTitle: string,
    sessionDate: any,
    attendeeCount: number,
    maxGuests: number
  ): Promise<void> {
    const formattedDate = this.formatDate(sessionDate);

    const emailContent: EmailOptions = {
      to: email,
      subject: `Reminder: ${sessionTitle} starts in 24 hours`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #8B2635; margin-bottom: 10px;">Session Reminder</h1>
          <p style="font-size: 16px; color: #333; margin-bottom: 30px;">Your session is starting in 24 hours.</p>
          
          <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #8B2635; margin-top: 0;">${sessionTitle}</h2>
            <p style="margin: 8px 0;"><strong>Date & Time:</strong> ${formattedDate}</p>
            <p style="margin: 8px 0;"><strong>Attendees:</strong> ${attendeeCount} / ${maxGuests}</p>
          </div>

          <p style="color: #333; font-size: 14px; margin-top: 20px;">Make sure you're prepared and ready to welcome your guests!</p>
        </div>
      `,
      text: `Reminder: ${sessionTitle} starts in 24 hours\n\nDate: ${formattedDate}\nAttendees: ${attendeeCount} / ${maxGuests}`,
    };

    await this.sendEmail(emailContent);
  }

  async sendSessionFullyBooked(
    email: string,
    sessionTitle: string,
    sessionDate: any,
    maxGuests: number
  ): Promise<void> {
    const formattedDate = this.formatDate(sessionDate);

    const emailContent: EmailOptions = {
      to: email,
      subject: `Session Fully Booked: ${sessionTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #8B2635; margin-bottom: 10px;">Session Fully Booked</h1>
          <p style="font-size: 16px; color: #333; margin-bottom: 30px;">Great news! Your session has reached full capacity.</p>
          
          <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #8B2635; margin-top: 0;">${sessionTitle}</h2>
            <p style="margin: 8px 0;"><strong>Date & Time:</strong> ${formattedDate}</p>
            <p style="margin: 8px 0;"><strong>Capacity:</strong> ${maxGuests} guests</p>
          </div>

          <p style="color: #333; font-size: 14px; margin-top: 20px;">All ${maxGuests} spots have been filled. You're all set!</p>
        </div>
      `,
      text: `Session Fully Booked: ${sessionTitle}\n\nDate: ${formattedDate}\nCapacity: ${maxGuests} guests`,
    };

    await this.sendEmail(emailContent);
  }
}

export default new EmailService();

