import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../database/prisma.service';

/** How long a just-rotated token still works, so a lost response does not sign the user out. */
export const ROTATION_GRACE_MS = 60_000;

export const newRefreshToken = () => randomBytes(32).toString('base64url');

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/** Signs the user out everywhere once their current access token expires. */
export const revokeUserTokens = (prisma: PrismaService, userId: string) =>
  prisma.refresh_tokens.updateMany({
    where: { user_id: userId, revoked_at: null },
    data: { revoked_at: new Date() },
  });
