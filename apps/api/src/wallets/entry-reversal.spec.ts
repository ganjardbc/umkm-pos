import { EntryReversalService } from './entry-reversal.service';

const entry = {
  id: 'e1',
  wallet_id: 'w1',
  outlet_id: 'o1',
  direction: 'out',
  amount: 100,
  category: 'operasional',
  category_id: null,
  transfer_id: null,
  reverses_entry_id: null,
  cash_session_id: null as string | null,
  occurred_at: new Date('2026-12-01'),
};

function setup(
  found: object,
  {
    session = null as object | null,
    done = 0,
    open = [] as string[],
    type = 'bank',
  } = {},
) {
  const tx = {
    wallet_entries: {
      count: jest.fn().mockResolvedValue(done),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    cash_sessions: { findFirst: jest.fn().mockResolvedValue(session) },
  };
  const wallets = {
    outletsWith: jest.fn().mockResolvedValue('all'),
    getScopedWallet: jest.fn((id: string) => Promise.resolve({ id, type })),
    lockWallets: jest.fn().mockResolvedValue(open),
    recordEntry: jest.fn((_tx, input) =>
      Promise.resolve({ id: 'r1', ...input }),
    ),
    auditSessionEntry: jest.fn(),
    movementResult: jest.fn(),
  };
  const prisma = {
    wallet_entries: { findFirst: jest.fn().mockResolvedValue(found) },
    $transaction: (run: (client: unknown) => unknown) => run(tx),
  };
  const service = new EntryReversalService(prisma as never, wallets as never);
  const written = () => wallets.recordEntry.mock.calls.map((c) => c[1]);
  return { run: () => service.reverse('e1', 'm1', 'u1'), written };
}

describe('EntryReversalService', () => {
  it('writes one opposite entry, linked only to the running session', async () => {
    const { run, written } = setup(
      { ...entry, cash_session_id: 's1' },
      { open: ['s1'], type: 'cash' },
    );
    await run();
    expect(written()).toEqual([
      expect.objectContaining({
        direction: 'in',
        category: 'operasional',
        reversesEntryId: 'e1',
        linkSession: true,
      }),
    ]);
  });

  it('offsets a mistake the drawer count already absorbed', async () => {
    const { run, written } = setup(
      { ...entry, cash_session_id: 's0' },
      { session: { id: 's0' }, type: 'cash' },
    );
    await run();
    expect(written()).toEqual([
      expect.objectContaining({ direction: 'in', linkSession: false }),
      expect.objectContaining({
        direction: 'out',
        category: 'selisih_kas',
        reversesEntryId: 'r1',
        linkSession: false,
      }),
    ]);
  });

  it.each([
    [{ category: 'penjualan' }, 0, 'tidak bisa dikoreksi'],
    [{ reverses_entry_id: 'x' }, 0, 'Catatan koreksi'],
    [{}, 1, 'sudah dikoreksi'],
  ])('refuses %o', async (change, done, message) => {
    const { run, written } = setup({ ...entry, ...change }, { done });
    await expect(run()).rejects.toThrow(message);
    expect(written()).toEqual([]);
  });
});
