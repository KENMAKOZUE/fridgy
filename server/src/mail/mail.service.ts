
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  // null, если SMTP не настроен: сервер всё равно запускается, письма не отправляются
  private readonly transporter: Transporter | null = null;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    const port = Number(this.config.get<string>('SMTP_PORT', '587'));
    const user = this.config.get<string>('SMTP_USER');
    const password = this.config.get<string>('SMTP_PASSWORD');

    // Для локальной разработки SMTP не обязателен: без него ссылка сброса пароля
    // печатается в лог сервера (только вне production), остальное приложение работает
    if (!host || !user || !password) {
      this.logger.warn(
        'SMTP_HOST, SMTP_USER or SMTP_PASSWORD is not set: password reset emails are disabled',
      );
      return;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass: password },
    });
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const frontendUrl = this.config
      .get<string>('FRONTEND_URL', 'http://localhost:5173')
      .replace(/\/+$/, '');

    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const from = this.config.get<string>('SMTP_USER');

    if (!this.transporter) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.error('Password reset email not sent: SMTP is not configured');
      } else {
        this.logger.warn(`SMTP is not configured. Password reset link: ${resetUrl}`);
      }
      return;
    }

    await this.transporter.sendMail({
      from,
      to: email,
      subject: 'Fridgy — password reset',
      text: [
        'We received a request to reset your Fridgy password.',
        '',
        `Open this link to set a new password: ${resetUrl}`,
        '',
        'This link expires in 15 minutes. If you did not request a reset, ignore this email.',
      ].join('\n'),
      html: `
        <h2>Reset your Fridgy password</h2>
        <p>We received a request to reset your password.</p>
        <p><a href="${resetUrl}">Set a new password</a></p>
        <p>This link expires in 15 minutes. If you did not request a reset, ignore this email.</p>
      `,
    });

    this.logger.log('Password reset email sent');
  }

  async verifyConnection(): Promise<void> {
    if (!this.transporter) {
      this.logger.warn('SMTP is not configured, nothing to verify');
      return;
    }
    await this.transporter.verify();
    this.logger.log('SMTP connection verified');
  }
}
