
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter;

  onModuleInit() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !port || !user || !pass) {
      throw new Error('SMTP configuration is incomplete');
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user,
        pass,
      },
    });

    this.logger.log('SMTP transporter initialized');
  }

  async sendVerificationOtp(email: string, otp: string): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: email,
        subject: 'Verify your Nexora account',
        text: `Your Nexora verification code is ${otp}. It expires in 5 minutes.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 24px;">
            <h2 style="color: #605DBA;">Welcome to Nexora!</h2>
            <p>Use the verification code below to verify your email address.</p>
            <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; padding: 20px; background: #f4f3ff; text-align: center;">
              ${otp}
            </div>
            <p>This code expires in <strong>5 minutes</strong>.</p>
            <p>If you did not create a Nexora account, you can ignore this email.</p>
          </div>
        `,
      });

      this.logger.log(`Verification email sent to ${email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send verification email to ${email}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to send verification email',
      );
    }
  }

  async sendPasswordResetOtp(email: string, otp: string): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: email,
        subject: 'Reset your Nexora password',
        text: `Your Nexora password reset code is ${otp}. It expires in 5 minutes. If you did not request this, please secure your account immediately.`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: auto; padding: 32px 24px; background: #0b0f17; color: #f8fafc; border-radius: 16px; border: 1px solid #1f293d;">
            <div style="margin-bottom: 24px; display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px;">Nexora <span style="color: #00F5A0; font-family: monospace; font-size: 12px;">.os</span></span>
            </div>
            <h2 style="color: #ffffff; font-size: 22px; font-weight: 700; margin-bottom: 8px;">Reset your password</h2>
            <p style="color: #94a3b8; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">
              We received a request to reset the password for your Nexora account. Use the 6-digit verification code below to proceed:
            </p>

            <div style="font-size: 32px; font-weight: 800; letter-spacing: 10px; padding: 20px; background: #111726; color: #00F5A0; border-radius: 12px; border: 1px solid rgba(0, 245, 160, 0.25); text-align: center; margin-bottom: 24px; font-family: 'JetBrains Mono', monospace;">
              ${otp}
            </div>

            <p style="color: #cbd5e1; font-size: 13px; line-height: 1.6; margin-bottom: 16px;">
              ⏱️ This code expires in <strong style="color: #ffffff;">5 minutes</strong>.
            </p>

            <div style="padding: 14px 16px; background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.2); border-radius: 10px; margin-bottom: 24px;">
              <p style="color: #fca5a5; font-size: 12px; line-height: 1.5; margin: 0;">
                ⚠️ <strong>Security Notice:</strong> Never share this verification code with anyone. Nexora support staff will never ask for your code.
              </p>
            </div>

            <p style="color: #64748b; font-size: 12px; line-height: 1.5; border-top: 1px solid #1f293d; padding-top: 20px; margin-top: 24px;">
              If you did not request a password reset, no further action is required; your password remains unchanged.
            </p>
          </div>
        `,
      });

      this.logger.log(`Password reset email sent to ${email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send password reset email to ${email}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to send password reset email',
      );
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private assertValidInviteUrl(inviteUrl: string): string {
    let parsed: URL;
    try {
      parsed = new URL(inviteUrl);
    } catch {
      throw new InternalServerErrorException('Invalid invitation URL');
    }

    if (parsed.username || parsed.password) {
      throw new InternalServerErrorException(
        'Invitation URL must not contain credentials',
      );
    }

    const rawFrontendUrl = process.env.FRONTEND_URL?.trim();
    if (!rawFrontendUrl && process.env.NODE_ENV === 'production') {
      throw new InternalServerErrorException(
        'FRONTEND_URL must be configured in production',
      );
    }

    const expectedFrontendUrl = (
      rawFrontendUrl || 'http://localhost:5173'
    ).replace(/\/+$/, '');

    let expectedOrigin: string;
    try {
      expectedOrigin = new URL(expectedFrontendUrl).origin;
    } catch {
      throw new InternalServerErrorException(
        'Invalid FRONTEND_URL configuration',
      );
    }

    if (parsed.origin !== expectedOrigin) {
      throw new InternalServerErrorException(
        'Invitation URL origin does not match configured frontend origin',
      );
    }

    return parsed.toString();
  }

  async sendRecruiterInvitationEmail(params: {
    email: string;
    name: string;
    organizationName: string;
    inviteUrl: string;
  }): Promise<void> {
    const safeUrl = this.assertValidInviteUrl(params.inviteUrl);
    const safeName = this.escapeHtml(params.name.trim());
    const safeOrgName = this.escapeHtml(params.organizationName.trim());

    try {
      await this.transporter.sendMail({
        from: `"Nexora Security" <${process.env.MAIL_FROM ?? 'no-reply@nexora.local'}>`,
        to: params.email,
        subject: `You are invited to join ${params.organizationName.trim()} on Nexora`,
        text: [
          `Hi ${params.name.trim()},`,
          '',
          `You have been invited to join ${params.organizationName.trim()} as a Recruiter on Nexora.`,
          '',
          `Accept your invitation here: ${safeUrl}`,
          '',
          'This invitation expires in 7 days.',
          'If you did not expect this invitation, you can safely ignore this email.',
        ].join('\n'),
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px; background: #0f1623; color: #e2e8f0; border-radius: 16px; border: 1px solid #1f293d;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 24px;">
              <span style="display: inline-block; width: 32px; height: 32px; line-height: 32px; text-align: center; background: #10b981; color: #0b0f17; font-weight: 800; border-radius: 8px;">N</span>
              <span style="font-size: 18px; font-weight: 700; color: #ffffff;">Nexora</span>
            </div>
            <h2 style="color: #ffffff; font-size: 20px; margin: 0 0 12px 0;">Recruiter Invitation</h2>
            <p style="color: #94a3b8; font-size: 14px; line-height: 1.6; margin-bottom: 16px;">
              Hi <strong style="color: #ffffff;">${safeName}</strong>,
            </p>
            <p style="color: #94a3b8; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">
              You have been invited to join <strong style="color: #ffffff;">${safeOrgName}</strong> as a <strong style="color: #10b981;">Recruiter</strong> on Nexora.
            </p>
            <div style="text-align: center; margin-bottom: 24px;">
              <a href="${safeUrl}" style="display: inline-block; padding: 12px 28px; background: #10b981; color: #0b0f17; font-weight: 700; font-size: 14px; text-decoration: none; border-radius: 10px;">
                Accept Invitation
              </a>
            </div>
            <p style="color: #cbd5e1; font-size: 13px; line-height: 1.6; margin-bottom: 16px;">
              This invitation expires in <strong style="color: #ffffff;">7 days</strong>.
            </p>
            <p style="color: #64748b; font-size: 12px; line-height: 1.5; border-top: 1px solid #1f293d; padding-top: 20px; margin-top: 24px;">
              Security Notice: If you did not expect this invitation, you can safely ignore this email.
            </p>
          </div>
        `,
      });

      this.logger.log(`Recruiter invitation email sent to ${params.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send recruiter invitation email to ${params.email}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to send recruiter invitation email',
      );
    }
  }

  async sendRecruiterResponseEmail(params: {
    adminEmail: string;
    recruiterName: string;
    recruiterEmail: string;
    organizationName: string;
    decision: 'ACCEPTED' | 'DECLINED';
  }): Promise<void> {
    const actionText =
      params.decision === 'ACCEPTED' ? 'accepted' : 'declined';
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: params.adminEmail,
        subject: `Recruiter invitation ${actionText} — ${params.organizationName}`,
        text: `${params.recruiterName} (${params.recruiterEmail}) has ${actionText} your recruiter invitation to ${params.organizationName}.`,
      });
      this.logger.log(
        `Recruiter response (${params.decision}) notification sent to ${params.adminEmail}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send recruiter response notification to ${params.adminEmail}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        'Unable to send recruiter response notification email',
      );
    }
  }
}
