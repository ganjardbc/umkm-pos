import { assignOwnersToOutlet } from './assign-owners';

describe('assignOwnersToOutlet', () => {
  const input = { merchantId: 'm1', outletId: 'o2', userId: 'u1' };
  const makeTx = (owners: object[]) => ({
    user_roles: {
      findMany: jest.fn().mockResolvedValue(owners),
      createMany: jest.fn(),
    },
  });

  it('adds every owner of this merchant to the new outlet', async () => {
    const tx = makeTx([{ user_id: 'u1', role_id: 'owner' }]);
    await assignOwnersToOutlet(tx as never, input);
    expect(tx.user_roles.findMany.mock.calls[0][0].where).toEqual({
      roles: { name: 'owner' },
      users: { merchant_id: 'm1' },
    });
    expect(tx.user_roles.createMany).toHaveBeenCalledWith({
      data: [
        {
          user_id: 'u1',
          role_id: 'owner',
          outlet_id: 'o2',
          created_by: 'u1',
          updated_by: 'u1',
        },
      ],
    });
  });

  it('writes nothing when the merchant has no owner yet', async () => {
    const tx = makeTx([]);
    await assignOwnersToOutlet(tx as never, input);
    expect(tx.user_roles.createMany).not.toHaveBeenCalled();
  });
});
