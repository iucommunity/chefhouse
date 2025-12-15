import * as nodemailer from 'nodemailer'
import * as functions from 'firebase-functions'

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
}

class EmailService {
  private transporter: nodemailer.Transporter | null = null
  private initialized: boolean = false

  private initializeTransporter(): void {
    if (this.initialized) {
      return
    }

    this.initialized = true

    const smtpUser = functions.config().smtp?.user
    const smtpPass = functions.config().smtp?.pass
    const smtpHost = functions.config().smtp?.host || 'smtp.gmail.com'
    const smtpPort = parseInt(functions.config().smtp?.port || '587', 10)
    const smtpSecure = functions.config().smtp?.secure === 'true'

    if (smtpUser && smtpPass) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      })
      console.log('✅ Email service configured')
    } else {
      console.warn('⚠️  Email not configured - emails will be logged to console')
    }
  }

  private async sendEmail(options: EmailOptions): Promise<void> {
    this.initializeTransporter()

    if (!this.transporter) {
      console.log('\n' + '='.repeat(80))
      console.log('📧 EMAIL (Not Configured - Development Mode)')
      console.log('='.repeat(80))
      console.log(`To: ${options.to}`)
      console.log(`Subject: ${options.subject}`)
      console.log('\n📝 Email Content:')
      console.log(options.text || options.html.replace(/<[^>]*>/g, ''))
      console.log('\n' + '='.repeat(80) + '\n')
      return
    }

    try {
      const smtpUser = functions.config().smtp?.user || 'noreply@chefhouse.com'
      const mailOptions = {
        from: `ChefHouse <${smtpUser}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || options.html.replace(/<[^>]*>/g, ''),
      }

      const info = await this.transporter.sendMail(mailOptions)
      console.log('✅ Email sent successfully:', info.messageId)
      console.log(`📧 Sent to: ${options.to}`)
    } catch (error: any) {
      console.error('❌ Failed to send email:', error.message)
      throw error
    }
  }

  async sendVerificationEmail(email: string, token: string, userId: string): Promise<void> {
    const frontendUrl = functions.config().app?.frontend_url || 'http://localhost:5173'
    const verificationUrl = `${frontendUrl}/auth/verify-email?token=${token}`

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

    await this.sendEmail(emailContent)
  }

  async sendMagicLink(email: string, token: string, userId: string): Promise<void> {
    const frontendUrl = functions.config().app?.frontend_url || 'http://localhost:5173'
    const magicLinkUrl = `${frontendUrl}/auth/magic-link?token=${token}`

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

    await this.sendEmail(emailContent)
  }
}

export const emailService = new EmailService()
export const sendVerificationEmail = (email: string, token: string, userId: string) =>
  emailService.sendVerificationEmail(email, token, userId)
export const sendMagicLink = (email: string, token: string, userId: string) =>
  emailService.sendMagicLink(email, token, userId)

