// Email service for sending verification and magic link emails
import nodemailer from 'nodemailer'

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
}

class EmailService {
  private transporter: nodemailer.Transporter | null = null
  private initialized: boolean = false

  private isEmailConfigured(): boolean {
    const hasUser = !!process.env.SMTP_USER
    const hasPass = !!process.env.SMTP_PASS
    const hasHost = !!process.env.SMTP_HOST
    const isGmail = hasUser && process.env.SMTP_USER!.includes('@gmail.com')
    
    // Debug logging (only in development)
    if (process.env.NODE_ENV === 'development') {
      console.log('📧 Email Config Check:')
      console.log(`  SMTP_USER: ${hasUser ? '✅ Set' : '❌ Missing'}`)
      console.log(`  SMTP_PASS: ${hasPass ? '✅ Set' : '❌ Missing'}`)
      console.log(`  SMTP_HOST: ${hasHost ? `✅ ${process.env.SMTP_HOST}` : '⚠️  Not set (will use Gmail default)'}`)
    }
    
    return !!(hasUser && hasPass && (hasHost || isGmail))
  }

  private initializeTransporter(): void {
    // Lazy initialization - check config when actually needed (after dotenv loads)
    if (this.initialized) {
      return
    }

    this.initialized = true

    if (this.isEmailConfigured()) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS, // For Gmail, use App Password
        },
      })
      console.log('✅ Email service configured - emails will be sent to inbox')
      console.log(`📧 Using SMTP: ${process.env.SMTP_HOST || 'smtp.gmail.com'}`)
    } else {
      console.log('⚠️  Email not configured - verification links will be logged to console')
      console.log('💡 To enable email, add SMTP_USER and SMTP_PASS to backend/.env')
    }
  }

  private async sendEmail(options: EmailOptions): Promise<void> {
    // Initialize transporter when actually sending (ensures dotenv has loaded)
    this.initializeTransporter()

    if (!this.transporter) {
      // Fallback to console logging if email is not configured
      console.log('\n' + '='.repeat(80))
      console.log('📧 EMAIL (Not Configured - Development Mode)')
      console.log('='.repeat(80))
      console.log(`To: ${options.to}`)
      console.log(`Subject: ${options.subject}`)
      console.log('\n📝 Email Content:')
      console.log(options.text || options.html.replace(/<[^>]*>/g, ''))
      console.log('\n' + '='.repeat(80))
      console.log('⚠️  To send real emails, configure SMTP settings in .env file')
      console.log('📖 See SETUP.md for instructions')
      console.log('='.repeat(80) + '\n')
      return
    }

    try {
      const mailOptions = {
        from: `ChefHouse <${process.env.SMTP_USER}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || options.html.replace(/<[^>]*>/g, ''), // Strip HTML for text version
      }

      const info = await this.transporter.sendMail(mailOptions)
      console.log('✅ Email sent successfully:', info.messageId)
      console.log(`📧 Sent to: ${options.to}`)
    } catch (error: any) {
      console.error('❌ Failed to send email:', error.message)
      // Fallback to console logging on error
      console.log('\n' + '='.repeat(80))
      console.log('📧 EMAIL (Failed to Send - Showing in Console)')
      console.log('='.repeat(80))
      console.log(`To: ${options.to}`)
      console.log(`Subject: ${options.subject}`)
      console.log('\n📝 Email Content:')
      console.log(options.text || options.html.replace(/<[^>]*>/g, ''))
      console.log('\n' + '='.repeat(80) + '\n')
      throw error
    }
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/verify-email?token=${token}`
    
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
    }

    // Send email (will use SMTP if configured, otherwise console)
    await this.sendEmail(emailContent)
  }

  async sendMagicLink(email: string, token: string): Promise<void> {
    const magicLinkUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/magic-link?token=${token}`
    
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
    }

    // Send email (will use SMTP if configured, otherwise console)
    await this.sendEmail(emailContent)
  }
}

export default new EmailService()
