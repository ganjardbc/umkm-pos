import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import { MailService } from '../mail/mail.service';
import { revokeUserTokens } from '../auth/refresh-tokens';
import { PrismaService } from '../database/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SetPinDto } from './dto/set-pin.dto';
import { ChangeEmailDto } from './dto/change-email.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { DeactivateAccountDto } from './dto/deactivate-account.dto';
import { UpdateSiteSettingsDto } from './dto/update-site-settings.dto';
import * as bcrypt from 'bcrypt';
import { UploadsService } from '../uploads/uploads.service';

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;

interface PendingEmail {
  email: string;
  code: string;
  sentAt: number;
  attempts: number;
}

@Injectable()
export class SettingsService {
  // Keyed by user id, so a code only works for whoever asked for it.
  // shortcut: in memory, lost on restart; move to the DB before running a second API instance.
  private pendingEmails = new Map<string, PendingEmail>();

  constructor(
    private prisma: PrismaService,
    private uploadsService: UploadsService,
    private mailService: MailService,
  ) {}

  /** Across all merchants: login finds a user by email alone. */
  private async assertEmailFree(email: string, userId: string) {
    const other = await this.prisma.users.findFirst({
      where: { email, id: { not: userId } },
    });
    if (other) {
      throw new ConflictException('Email already in use');
    }
  }

  private async attachSignedAvatar<
    T extends { avatar_upload_id?: string | null; avatar?: string | null },
  >(user: T): Promise<T> {
    if (!user?.avatar_upload_id) return user;

    return {
      ...user,
      avatar: (
        await this.uploadsService.generateSignedUrl(user.avatar_upload_id)
      ).url,
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        avatar_upload_id: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.attachSignedAvatar(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updatedUser = await this.prisma.users.update({
      where: { id: userId },
      data: {
        name: dto.name,
        avatar: dto.avatar,
        updated_at: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        avatar_upload_id: true,
        updated_at: true,
      },
    });
    return this.attachSignedAvatar(updatedUser);
  }

  async setPin(userId: string, dto: SetPinDto) {
    const user = await this.prisma.users.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const ok = await bcrypt.compare(dto.currentPassword, user.password_hash);
    if (!ok) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.prisma.users.update({
      where: { id: userId },
      data: {
        pin_hash: await bcrypt.hash(dto.pin, 10),
        updated_at: new Date(),
      },
    });
    return { pin_set: true };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from current password',
      );
    }

    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.currentPassword,
      user.password_hash,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);

    await revokeUserTokens(this.prisma, userId);

    return this.prisma.users.update({
      where: { id: userId },
      data: {
        password_hash: hashedPassword,
        updated_at: new Date(),
      },
      select: {
        id: true,
        email: true,
        updated_at: true,
      },
    });
  }

  async requestEmailVerification(userId: string, dto: VerifyEmailDto) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.assertEmailFree(dto.email, userId);

    const previous = this.pendingEmails.get(userId);
    if (previous && Date.now() - previous.sentAt < RESEND_COOLDOWN_MS) {
      throw new HttpException(
        'Please wait a minute before requesting a new code',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Stored before sending, so parallel requests hit the cooldown.
    const pending: PendingEmail = {
      email: dto.email,
      code: randomInt(100000, 1000000).toString(),
      sentAt: Date.now(),
      attempts: 0,
    };
    this.pendingEmails.set(userId, pending);

    try {
      await this.mailService.send(
        dto.email,
        'Kode verifikasi email',
        `Kode verifikasi Anda: ${pending.code}. Berlaku 10 menit. Abaikan email ini jika Anda tidak memintanya.`,
      );
    } catch (error) {
      this.pendingEmails.delete(userId);
      throw error;
    }

    return {
      success: true,
      message: 'Verification code sent to email',
    };
  }

  async updateEmail(userId: string, dto: ChangeEmailDto) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const pending = this.pendingEmails.get(userId);
    if (!pending || pending.email !== dto.newEmail) {
      throw new BadRequestException('Verification code not found or expired');
    }

    // Exhausted entries stay until replaced, so the resend cooldown still applies.
    if (
      Date.now() - pending.sentAt > CODE_TTL_MS ||
      pending.attempts >= MAX_CODE_ATTEMPTS
    ) {
      throw new BadRequestException('Verification code expired');
    }

    if (pending.code !== dto.verificationCode) {
      pending.attempts += 1;
      throw new BadRequestException('Invalid verification code');
    }

    await this.assertEmailFree(dto.newEmail, userId);

    this.pendingEmails.delete(userId);

    return this.prisma.users.update({
      where: { id: userId },
      data: {
        email: dto.newEmail,
        updated_at: new Date(),
      },
      select: {
        id: true,
        email: true,
        updated_at: true,
      },
    });
  }

  async deactivateAccount(userId: string, dto: DeactivateAccountDto) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.password_hash,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Password is incorrect');
    }

    await revokeUserTokens(this.prisma, userId);

    return this.prisma.users.update({
      where: { id: userId },
      data: {
        is_active: false,
        updated_at: new Date(),
      },
      select: {
        id: true,
        email: true,
        is_active: true,
        updated_at: true,
      },
    });
  }

  getSiteSettings() {
    return {
      darkMode: false,
      language: 'en',
      timezone: 'UTC',
      notificationsEnabled: true,
    };
  }

  async updateSiteSettings(userId: string, dto: UpdateSiteSettingsDto) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      success: true,
      data: {
        darkMode: dto.darkMode ?? false,
        language: dto.language ?? 'en',
        timezone: dto.timezone ?? 'UTC',
        notificationsEnabled: dto.notificationsEnabled ?? true,
      },
    };
  }
}
