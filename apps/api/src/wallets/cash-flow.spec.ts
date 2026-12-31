import { CashFlowService } from './cash-flow.service';

const wallet = (id: string) => ({
  id,
  name: id,
  type: 'bank',
  outlet_name: null,
  is_active: true,
});
const sum = (
  wallet_id: string,
  direction: string,
  category: string,
  amount: number,
) => ({
  wallet_id,
  direction,
  category,
  category_id: null,
  _sum: { amount },
});

function service(before: object[], entries: object[], corrections: object[]) {
  const groupBy = jest
    .fn()
    .mockResolvedValueOnce(before)
    .mockResolvedValueOnce(entries)
    .mockResolvedValueOnce(corrections);
  return new CashFlowService(
    {
      wallet_entries: { groupBy },
      entry_categories: { findMany: jest.fn().mockResolvedValue([]) },
    } as never,
    {
      findBalances: jest.fn().mockResolvedValue([wallet('a'), wallet('b')]),
    } as never,
  );
}

const range = { date_from: '2026-12-01', date_to: '2026-12-31' };

describe('CashFlowService', () => {
  it('lowers the corrected category and keeps transfers out of the totals', async () => {
    const report = await service(
      [sum('a', 'in', 'saldo_awal', 1000)],
      [
        sum('a', 'out', 'sewa', 300),
        sum('a', 'out', 'pindah_dana', 200),
        sum('b', 'in', 'pindah_dana', 200),
      ],
      [sum('a', 'in', 'sewa', 100)],
    ).report('m1', 'u1', range);

    expect(report.wallets[0]).toMatchObject({
      opening_balance: 1000,
      total_in: 0,
      total_out: 400,
      closing_balance: 600,
    });
    expect(report.totals).toMatchObject({
      total_in: 0,
      total_out: 200,
      transfer_net: 0,
      closing_balance: 800,
    });
    expect(report.totals.out).toEqual([
      expect.objectContaining({ category: 'sewa', amount: 200 }),
    ]);
  });

  it('refuses a reversed range and a wallet the user cannot read', async () => {
    const run = (query: object) =>
      service([], [], []).report('m1', 'u1', { ...range, ...query });
    await expect(run({ date_from: '2027-01-01' })).rejects.toThrow('date_from');
    await expect(run({ wallet_id: 'z' })).rejects.toThrow('not found');
  });
});
