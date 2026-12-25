import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../database/prisma.service';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { SCOPE_BY_OUTLET_KEY } from '../decorators/scope-by-outlet.decorator';
import {
  OUTLET_FROM_KEY,
  OutletFromRule,
} from '../decorators/outlet-from.decorator';
import { isPlatformAdminMerchant } from '../constants/admin.constants';

/**
 * Permission Guard
 * Checks if user has required permission for the endpoint
 *
 * When the request targets outlets (outlet_id in params/body/query, the
 * @ScopeByOutlet field, or the record named by @OutletFrom), the permission must
 * come from a role at each of them. Otherwise any of the user's roles will do.
 * An owner's roles apply to every outlet of the merchant, and platform admins
 * work across merchants.
 *
 * The X-Outlet-Id header is ignored: the client can simply leave it out.
 *
 * Works with @RequirePermission() decorator
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Get required permission from decorator
    const required = this.reflector.getAllAndOverride<string[]>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no permission required, allow access
    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Get user's permissions from database
    // User -> UserRoles -> Roles -> RolePermissions -> Permissions
    const userPermissions = await this.prisma.user_roles.findMany({
      where: {
        user_id: user.id,
      },
      include: {
        roles: {
          include: {
            role_permissions: {
              include: {
                permissions: true,
              },
            },
          },
        },
      },
    });

    const codesOf = (rows: typeof userPermissions) =>
      rows.flatMap((userRole) =>
        userRole.roles.role_permissions.map((rp) => rp.permissions.code),
      );
    const allowed = (rows: typeof userPermissions) => {
      const codes = codesOf(rows);
      return required.some((code) => codes.includes(code));
    };
    const denied = new ForbiddenException(
      `Permission denied. Required: ${required.join(' or ')}`,
    );

    // Check if user has required permission
    if (!allowed(userPermissions)) {
      throw denied;
    }

    if (isPlatformAdminMerchant(user.merchant?.slug)) {
      return true;
    }

    const outletIds = await this.targetOutlets(context, request);
    if (outletIds.length === 0) {
      return true;
    }

    const owned = await this.prisma.outlets.count({
      where: { id: { in: outletIds }, merchant_id: user.merchant_id },
    });
    if (owned !== outletIds.length) {
      throw denied;
    }

    if (userPermissions.some((userRole) => userRole.roles.name === 'owner')) {
      return true;
    }

    for (const outletId of outletIds) {
      const here = userPermissions.filter((r) => r.outlet_id === outletId);
      if (!allowed(here)) {
        throw denied;
      }
    }

    return true;
  }

  /** Every outlet the request acts on. All of them are checked, not just one. */
  private async targetOutlets(context: ExecutionContext, request: any) {
    const targets = [context.getHandler(), context.getClass()];
    const values: unknown[] = [
      request.params?.outlet_id,
      request.params?.outletId,
      request.body?.outlet_id,
      request.query?.outlet_id,
    ];

    const scope = this.reflector.getAllAndOverride<string>(
      SCOPE_BY_OUTLET_KEY,
      targets,
    );
    if (scope) {
      const [source, field] = scope.split('.');
      values.push(request[source]?.[field]);
    }

    const from = this.reflector.getAllAndOverride<OutletFromRule>(
      OUTLET_FROM_KEY,
      targets,
    );
    const recordId = from && request.params?.[from.param];
    if (recordId) {
      const delegate = this.prisma[from.model] as unknown as {
        findUnique(args: object): Promise<{ outlet_id: string } | null>;
      };
      const record = await delegate.findUnique({
        where: { id: recordId },
        select: { outlet_id: true },
      });
      // Unknown record: nothing to scope, the service answers 404.
      values.push(record?.outlet_id);
    }

    const ids = values.filter((v) => v !== undefined && v !== null && v !== '');
    // Guards run before validation: a repeated query param arrives as an array.
    if (ids.some((id) => typeof id !== 'string')) {
      throw new ForbiddenException('Invalid outlet context');
    }
    return [...new Set(ids as string[])];
  }
}
