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
}

export default new EmailService();

