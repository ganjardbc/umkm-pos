import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createTransport } from 'nodemailer';

// Below the mobile client's 15s request timeout, so the failure reaches the user.
const SMTP_TIMEOUT_MS = 7000;

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async send(to: string, subject: string, text: string): Promise<void> {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, NODE_ENV } =
      process.env;

    if (!SMTP_HOST) {
      // Messages can hold secrets: only print them on a developer's machine.
      if (NODE_ENV === 'development') {
        this.logger.warn(`SMTP_HOST not set. Mail to ${to}: ${text}`);
        return;
      }
      this.logger.error('SMTP_HOST is not set, mail was not sent');
      throw new ServiceUnavailableException('Email service is not configured');
    }

    const port = Number(SMTP_PORT) || 587;
    const transport = createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      dnsTimeout: SMTP_TIMEOUT_MS,
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
    });

    try {
      await transport.sendMail({
        from: MAIL_FROM || SMTP_USER,
        to,
        subject,
        text,
      });
    } catch (error) {
      this.logger.error(`Mail was not sent: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Email could not be sent');
    }
  }
}
