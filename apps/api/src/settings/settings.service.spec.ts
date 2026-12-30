import { ServiceUnavailableException } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { MailService } from '../mail/mail.service';
import { SettingsService } from './settings.service';

const EMAIL = 'new@example.com';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

describe('SettingsService email change', () => {
  const prisma = {
    users: {
      findUnique: jest.fn().mockResolvedValue({ id: 'a' }),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };
  const mail = { send: jest.fn() };
  let service: SettingsService;

  const code = () =>
    /\d{6}/.exec((mail.send.mock.calls.at(-1) as string[])[2])![0];
  const wrong = () => (code() === '111111' ? '222222' : '111111');
  const request = (user = 'a') =>
    service.requestEmailVerification(user, { email: EMAIL });
  const confirm = (verificationCode: string, user = 'a') =>
    service.updateEmail(user, { newEmail: EMAIL, verificationCode });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    prisma.users.findFirst.mockResolvedValue(null);
    mail.send.mockResolvedValue(undefined);
    service = new SettingsService(prisma as never, {} as never, mail as never);
  });
  afterEach(() => jest.useRealTimers());

  it('changes the email with the mailed code', async () => {
    await request();
    await confirm(code());
    expect(prisma.users.update).toHaveBeenCalledTimes(1);
  });

  it('refuses the right code after five wrong ones', async () => {
    await request();
    for (let i = 0; i < 5; i++) {
      await expect(confirm(wrong())).rejects.toThrow('Invalid');
    }
    await expect(confirm(code())).rejects.toThrow('expired');
    await expect(request()).rejects.toMatchObject({ status: 429 });
  });

  it('refuses a code requested by another user', async () => {
    await request();
    await expect(confirm(code(), 'b')).rejects.toThrow('not found');
  });

  it('refuses an expired code', async () => {
    await request();
    jest.advanceTimersByTime(10 * 60 * 1000 + 1);
    await expect(confirm(code())).rejects.toThrow('expired');
  });

  it('allows a new code only after a minute', async () => {
    await request();
    await expect(request()).rejects.toMatchObject({ status: 429 });
    jest.advanceTimersByTime(60 * 1000);
    await expect(request()).resolves.toMatchObject({ success: true });
  });

  it('refuses an email used by anyone else', async () => {
    prisma.users.findFirst.mockResolvedValue({ id: 'other-merchant-user' });
    await expect(request()).rejects.toThrow('already in use');
    expect(prisma.users.findFirst).toHaveBeenCalledWith({
      where: { email: EMAIL, id: { not: 'a' } },
    });
  });

  it('keeps no code and no cooldown when sending fails', async () => {
    mail.send.mockRejectedValueOnce(new ServiceUnavailableException());
    await expect(request()).rejects.toMatchObject({ status: 503 });
    await expect(confirm(code())).rejects.toThrow('not found');
    await expect(request()).resolves.toMatchObject({ success: true });
  });
});

describe('MailService without SMTP_HOST', () => {
  const env = process.env;
  afterEach(() => {
    process.env = env;
  });

  it.each(['production', undefined])(
    'fails and logs no content when NODE_ENV is %s',
    async (nodeEnv) => {
      process.env = { ...env, SMTP_HOST: '', NODE_ENV: nodeEnv };
      const service = new MailService();
      const logger = service['logger'];
      const logs = [
        jest.spyOn(logger, 'warn').mockImplementation(),
        jest.spyOn(logger, 'error').mockImplementation(),
      ];

      await expect(service.send('a@b.co', 's', '123456')).rejects.toMatchObject(
        {
          status: 503,
        },
      );
      expect(JSON.stringify(logs.flatMap((l) => l.mock.calls))).not.toContain(
        '123456',
      );
    },
  );
});

describe('MailService over SMTP', () => {
  const env = process.env;
  const sendMail = jest.fn();
  beforeEach(() => {
    process.env = {
      ...env,
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      MAIL_FROM: 'noreply@example.com',
    };
    jest.mocked(createTransport).mockReturnValue({ sendMail } as never);
  });
  afterEach(() => {
    process.env = env;
  });

  it('sends over an encrypted connection', async () => {
    sendMail.mockResolvedValueOnce({});
    await new MailService().send('a@b.co', 'subject', 'text');
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ secure: false, requireTLS: true }),
    );
    expect(sendMail).toHaveBeenCalledWith({
      from: 'noreply@example.com',
      to: 'a@b.co',
      subject: 'subject',
      text: 'text',
    });
  });

  it('answers 503 when the server refuses', async () => {
    sendMail.mockRejectedValueOnce(new Error('refused'));
    const service = new MailService();
    jest.spyOn(service['logger'], 'error').mockImplementation();
    await expect(service.send('a@b.co', 's', 't')).rejects.toMatchObject({
      status: 503,
    });
  });
});
