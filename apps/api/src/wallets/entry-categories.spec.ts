import { EntryCategoriesService } from './entry-categories.service';
import { WalletsService } from './wallets.service';

const custom = {
  id: 'c1',
  merchant_id: 'm1',
  direction: 'out',
  base_category: 'operasional',
  is_active: true,
};

const prismaWith = (found: unknown, used = 0) => ({
  entry_categories: {
    findFirst: jest.fn().mockResolvedValue(found),
    create: jest.fn().mockRejectedValue({ code: 'P2002' }),
    update: jest.fn(({ data }) => Promise.resolve(data)),
  },
  wallet_entries: { count: jest.fn().mockResolvedValue(used) },
});

describe('EntryCategoriesService', () => {
  const service = (found: unknown, used = 0) =>
    new EntryCategoriesService(prismaWith(found, used) as never);

  it('rejects a group of the other direction and a duplicate name', async () => {
    expect(() =>
      service(null).create('m1', 'u1', {
        name: 'x',
        direction: 'in',
        base_category: 'sewa',
      }),
    ).toThrow('cannot move money');
    await expect(
      service(null).create('m1', 'u1', {
        name: 'x',
        direction: 'out',
        base_category: 'sewa',
      }),
    ).rejects.toThrow('sudah ada');
  });

  it('keeps the group of a used category', async () => {
    const change = { base_category: 'sewa' };
    await expect(
      service(custom, 1).update('c1', 'm1', 'u1', change),
    ).rejects.toThrow('Kelompok');
    await expect(
      service(custom).update('c1', 'm1', 'u1', change),
    ).resolves.toMatchObject(change);
  });

  it('refuses a missing, inactive or wrong-way category on an entry', async () => {
    for (const found of [null, { ...custom, direction: 'in' }]) {
      const wallets = new WalletsService(prismaWith(found) as never);
      await expect(
        wallets.createMovement('w1', 'm1', 'u1', {
          direction: 'out',
          category_id: 'c1',
          amount: 1,
        } as never),
      ).rejects.toThrow('tidak tersedia');
    }
  });
});
