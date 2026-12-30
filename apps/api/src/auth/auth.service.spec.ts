import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { hashToken, ROTATION_GRACE_MS } from './refresh-tokens';

describe('AuthService refresh tokens', () => {
  const tokens = {
    findUnique: jest.fn(),
    updateMany: jest.fn(),
    deleteMany: jest.fn(),
    create: jest.fn(),
  };
  const service = new AuthService(
    { refresh_tokens: tokens } as never,
    { sign: () => 'access' } as never,
    {} as never,
  );
  const row = (patch: object = {}) => ({
    id: 'r1',
    user_id: 'u1',
    expires_at: new Date(Date.now() + 1000),
    rotated_at: null,
    revoked_at: null,
    users: { email: 'a@b.c', is_active: true },
    ...patch,
  });

  beforeEach(() => jest.clearAllMocks());

  it('returns a new pair, rotates the old token, and stores only a hash', async () => {
    tokens.findUnique.mockResolvedValue(row());
    const pair = await service.refresh('old');

    expect(pair).toMatchObject({ access_token: 'access' });
    expect(tokens.findUnique.mock.calls[0][0].where.token_hash).toBe(
      hashToken('old'),
    );
    expect(tokens.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'r1', rotated_at: null } }),
    );
    expect(tokens.create.mock.calls[0][0].data.token_hash).toBe(
      hashToken(pair.refresh_token),
    );
  });

  it('still accepts a just-rotated token, without extending its grace', async () => {
    tokens.findUnique.mockResolvedValue(row({ rotated_at: new Date() }));
    await expect(service.refresh('old')).resolves.toBeDefined();
    expect(tokens.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['unknown', null],
    ['revoked', row({ revoked_at: new Date() })],
    ['expired', row({ expires_at: new Date(Date.now() - 1) })],
    [
      'rotated long ago',
      row({ rotated_at: new Date(Date.now() - ROTATION_GRACE_MS - 1000) }),
    ],
    ['inactive user', row({ users: { email: 'a@b.c', is_active: false } })],
  ])('refuses a %s token', async (_name, found) => {
    tokens.findUnique.mockResolvedValue(found);
    await expect(service.refresh('old')).rejects.toThrow(UnauthorizedException);
    expect(tokens.create).not.toHaveBeenCalled();
  });
});
