import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../../config/env.validation';

export interface SendPasswordResetEmailParams {
  to: string;
  otp: string;
  expiresInMinutes: number;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly configService: ConfigService<AppEnv, true>) {}

  async sendPasswordResetOtp(params: SendPasswordResetEmailParams): Promise<void> {
    const provider = this.configService.get('MAIL_PROVIDER', { infer: true });
    const nodeEnv = this.configService.get('NODE_ENV', { infer: true });

    if (provider === 'resend') {
      const apiKey = this.configService.get('RESEND_API_KEY', { infer: true });
      const from = this.configService.get('MAIL_FROM', { infer: true });

      const html = `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:0 auto;padding:28px;background:#141211;color:#F5F2EE;border-radius:16px;">
          <div style="font-size:12px;letter-spacing:0.14em;color:#F08A5D;font-weight:700;text-transform:uppercase;">Bookly Security</div>
          <h2 style="margin:8px 0 12px;font-size:20px;color:#FFFFFF;">Mã xác thực đặt lại mật khẩu</h2>
          <p style="font-size:14px;line-height:1.6;color:#C9C2BC;">
            Sử dụng mã OTP gồm 6 chữ số dưới đây để đặt lại mật khẩu tài khoản Bookly của bạn. Mã có hiệu lực trong <strong>${params.expiresInMinutes} phút</strong>.
          </p>
          <div style="margin:20px 0;padding:16px;text-align:center;background:#221E1C;border:1px solid #3B322E;border-radius:12px;font-size:28px;font-weight:800;letter-spacing:0.28em;color:#F08A5D;">
            ${params.otp}
          </div>
          <p style="font-size:12px;color:#8E857E;">
            Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này. Tuyệt đối không chia sẻ mã OTP cho bất kỳ ai.
          </p>
        </div>
      `;

      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [params.to],
            subject: `[Bookly] Mã đặt lại mật khẩu của bạn: ${params.otp}`,
            html,
          }),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          this.logger.error(
            `[MailService] Resend delivery failed (${res.status}): ${errText.slice(0, 300)}`,
          );
        } else {
          this.logger.log(
            `[MailService] Password reset OTP sent via Resend to ${params.to}`,
          );
        }
      } catch (error) {
        this.logger.error(
          `[MailService] Network error sending email via Resend: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
      return;
    }

    // Console provider (safe dev/test fallback — never logs raw OTP in production)
    if (nodeEnv !== 'production') {
      this.logger.log(
        `[PasswordReset] Issued 6-digit OTP for ${params.to}: ${params.otp} (expires in ${params.expiresInMinutes}m)`,
      );
    } else {
      this.logger.warn(
        `[MailService] MAIL_PROVIDER=console in production — configure MAIL_PROVIDER=resend to deliver OTP emails.`,
      );
    }
  }
}
