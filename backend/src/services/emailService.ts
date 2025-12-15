// Email service for sending verification and magic link emails
// For MVP, we'll use console logging. In production, integrate with SendGrid, Nodemailer, etc.

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
}

class EmailService {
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

    // For MVP: Log to console
    // In production: Use SendGrid, Nodemailer, AWS SES, etc.
    console.log('📧 Verification Email:', {
      to: email,
      subject: emailContent.subject,
      url: verificationUrl,
    })

    // TODO: Integrate with actual email service
    // await this.sendEmail(emailContent)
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

    // For MVP: Log to console
    console.log('📧 Magic Link Email:', {
      to: email,
      subject: emailContent.subject,
      url: magicLinkUrl,
    })

    // TODO: Integrate with actual email service
    // await this.sendEmail(emailContent)
  }

  // Placeholder for actual email sending
  private async sendEmail(options: EmailOptions): Promise<void> {
    // Integrate with SendGrid, Nodemailer, AWS SES, etc.
    // Example with Nodemailer:
    // const transporter = nodemailer.createTransport({...})
    // await transporter.sendMail(options)
  }
}

export default new EmailService()

