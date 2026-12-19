/** SMTP mailer with safe console fallback for local development. */
import nodemailer from 'nodemailer'
import { frontendUrl, isDevMode } from '../utils.js'

let transporter = null

export const mailerConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER)

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  }
  return transporter
}

const fromAddress = () => process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@nextinnovations.local'

async function deliver(to, subject, text, html) {
  if (!mailerConfigured()) {
    console.log(`\n[mailer:dev] To: ${to}\n[mailer:dev] Subject: ${subject}\n${text}\n`)
    return { sent: false, dev: true }
  }
  try {
    await getTransporter().sendMail({ from: fromAddress(), to, subject, text, html: html || text })
    return { sent: true }
  } catch (error) {
    console.error('[mailer] delivery failed:', error?.message)
    return { sent: false, error: error?.message }
  }
}

export async function sendVerificationEmail(user, token) {
  const link = `${frontendUrl()}/#/login?verify_email=${encodeURIComponent(token)}`
  const result = await deliver(
    user.email,
    'Verify your Next Innovations account',
    `Welcome ${user.fullName || ''}! Verify your email: ${link}\nThis link expires in 24 hours.`,
  )
  return { ...result, devToken: isDevMode() ? token : undefined }
}

export async function sendPasswordResetEmail(user, token) {
  const link = `${frontendUrl()}/#/reset-password?token=${encodeURIComponent(token)}`
  const result = await deliver(
    user.email,
    'Reset your Next Innovations password',
    `Password reset requested. Use this link within 1 hour: ${link}\nIf you did not request this, ignore this email.`,
  )
  return { ...result, devToken: isDevMode() ? token : undefined }
}

export async function sendNotificationEmail(user, title, message) {
  return deliver(user.email, title, `${message}\n\n— Next Innovations`)
}

export default { mailerConfigured, sendVerificationEmail, sendPasswordResetEmail, sendNotificationEmail }
