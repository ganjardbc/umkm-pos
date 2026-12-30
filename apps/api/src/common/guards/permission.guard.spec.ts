import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionGuard } from './permission.guard';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { SCOPE_BY_OUTLET_KEY } from '../decorators/scope-by-outlet.decorator';
import { OUTLET_FROM_KEY } from '../decorators/outlet-from.decorator';

const role = (outlet_id: string, name: string, ...codes: string[]) => ({
  outlet_id,
  roles: {
    name,
    role_permissions: codes.map((code) => ({ permissions: { code } })),
  },
});

describe('PermissionGuard outlet scoping', () => {
  // Outlets a, b and new belong to this merchant.
  const prisma = {
    user_roles: { findMany: jest.fn() },
    outlets: {
      count: jest.fn(({ where }) =>
        Promise.resolve(
          where.id.in.filter((id: string) => ['a', 'b', 'new'].includes(id))
            .length,
        ),
      ),
    },
    transactions: { findUnique: jest.fn() },
  };

  const run = (
    request: Record<string, unknown>,
    metadata: Record<string, unknown> = {},
    slug = 'toko',
    required = ['stock.adjust'],
  ) => {
    const reflector = {
      getAllAndOverride: (key: string) =>
        key === PERMISSION_KEY ? required : metadata[key],
    } as unknown as Reflector;
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { id: 'u', merchant_id: 'm', merchant: { slug } },
          params: {},
          body: {},
          query: {},
          ...request,
        }),
      }),
    } as unknown as ExecutionContext;
    return new PermissionGuard(reflector, prisma as never).canActivate(context);
  };

  beforeEach(() => {
    prisma.user_roles.findMany.mockResolvedValue([
      role('a', 'manager', 'stock.adjust'),
      role('b', 'cashier'),
    ]);
  });

  it('allows the outlet where the role grants it', async () => {
    await expect(run({ body: { outlet_id: 'a' } })).resolves.toBe(true);
  });

  it('keeps the any-role check when no outlet is named', async () => {
    await expect(run({})).resolves.toBe(true);
  });

  it.each([
    ['another outlet in the body', { body: { outlet_id: 'b' } }],
    ['another outlet in the query', { query: { outlet_id: 'b' } }],
    ['camelCase param', { params: { outletId: 'b' } }],
    [
      'allowed body, target query',
      { body: { outlet_id: 'a' }, query: { outlet_id: 'b' } },
    ],
    ['another merchant', { body: { outlet_id: 'other' } }],
    ['a repeated param', { query: { outlet_id: ['a', 'b'] } }],
  ])('refuses %s', async (_name, request) => {
    await expect(run(request)).rejects.toThrow(ForbiddenException);
  });

  it('checks the @ScopeByOutlet field', async () => {
    await expect(
      run({ params: { id: 'b' } }, { [SCOPE_BY_OUTLET_KEY]: 'params.id' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('checks the outlet of the record named by @OutletFrom', async () => {
    prisma.transactions.findUnique.mockResolvedValue({ outlet_id: 'b' });
    await expect(
      run(
        { params: { id: 't1' } },
        { [OUTLET_FROM_KEY]: { model: 'transactions', param: 'id' } },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('lets an owner act on an outlet with no role yet, only in their merchant', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      role('a', 'owner', 'stock.adjust'),
    ]);
    await expect(run({ body: { outlet_id: 'new' } })).resolves.toBe(true);
    await expect(run({ body: { outlet_id: 'other' } })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('accepts any one of several codes, still per outlet', async () => {
    const any = ['report.read', 'stock.adjust'];
    await expect(
      run({ body: { outlet_id: 'a' } }, {}, 'toko', any),
    ).resolves.toBe(true);
    await expect(
      run({ body: { outlet_id: 'b' } }, {}, 'toko', any),
    ).rejects.toThrow(ForbiddenException);
    await expect(run({}, {}, 'toko', ['report.read'])).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('does not scope platform admins', async () => {
    await expect(
      run({ body: { outlet_id: 'other' } }, {}, 'merchant-admin'),
    ).resolves.toBe(true);
  });
});
