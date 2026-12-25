import { ForbiddenException } from '@nestjs/common';
import { ShiftsService } from './shifts.service';

describe('who may close a shift', () => {
  const close = async (
    userId: string,
    { onDuty = false, owner = false, bySystem = false } = {},
  ) => {
    const prisma: any = {
      outlets: { findMany: jest.fn().mockResolvedValue([{ id: 'o1' }]) },
      shifts: {
        findFirst: jest.fn().mockResolvedValue({
          id: 's1',
          outlet_id: 'o1',
          status: 'open',
          shift_owner_id: 'boss',
          opening_cash: 0,
        }),
        update: jest.fn(),
      },
      shift_participants: {
        findFirst: jest.fn().mockResolvedValue(onDuty ? { id: 'p1' } : null),
        updateMany: jest.fn(),
      },
      user_roles: { count: jest.fn().mockResolvedValue(owner ? 1 : 0) },
      transactions: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { total_amount: 0 } }),
      },
      shift_cash_entries: { findMany: jest.fn().mockResolvedValue([]) },
      shift_audit_logs: { create: jest.fn() },
    };
    prisma.$transaction = (run: any) => run(prisma);
    const service = new ShiftsService(prisma);
    jest.spyOn(service, 'getShift').mockResolvedValue({} as any);
    await service.closeShift('s1', userId, 'm1', bySystem ? null : 0, bySystem);
    return prisma;
  };

  it('refuses someone who is neither on duty nor an owner', async () => {
    await expect(close('stranger')).rejects.toThrow(ForbiddenException);
  });

  it.each([
    ['the shift owner', 'boss', {}],
    ['an active participant', 'kasir', { onDuty: true }],
    ['an outlet owner', 'owner', { owner: true }],
    ['the auto close', 'stranger', { bySystem: true }],
  ])('lets %s close', async (_label, userId, options) => {
    const prisma = await close(userId, options);
    expect(prisma.shifts.update).toHaveBeenCalled();
  });
});
