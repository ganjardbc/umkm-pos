# ADR-005: Merchant-Scoped Roles

**Status:** Proposed (not implemented)
**Date:** 2026-12-26

---

## Context

The `roles` table has no `merchant_id`, and `name` is unique globally. All merchants share the same roles, so changing the cashier permissions for one merchant changes them for every merchant. Today only platform admins can manage roles (`/admin/roles`).

Merchants work differently. For example, one café lets a senior cashier cancel transactions, while another shop does not.

## Decision

Every merchant can create its own roles, with whatever names and permission combinations it needs. The feature is available to all merchants and is not tied to a plan.

- **System roles** (`roles.merchant_id IS NULL`): owner, admin, manager, cashier, viewer. Merchants cannot edit or delete them.
- **Merchant roles** (`roles.merchant_id` set): visible to and usable by that merchant only.
- **Permissions** stay global, because each code is tied to application code. Merchants only choose combinations of them.
- Role assignment stays **per outlet** through `user_roles`.

### Rules

| # | Rule |
|---|---|
| 1 | Managing roles requires `role.create`, `role.update`, or `role.delete`. |
| 2 | A user cannot grant a permission they do not hold. This applies both to **editing a role's permissions** and to **assigning a role** to a user. |
| 3 | A role change takes effect at every outlet, so the actor must be an owner, or hold the relevant permissions at every outlet where the role is in use (and at one outlet at least). |
| 4 | Merchants can only pick from the permissions of the system owner role. Platform permissions are not offered. |
| 5 | Merchants cannot assign the system `admin` role. The server rejects it; hiding it in the UI is not enough. |
| 6 | Only an owner can assign or revoke the owner role. The last owner of a merchant cannot be revoked. |
| 7 | A role that is still assigned to a user cannot be deleted. This needs an explicit check, because `user_roles` rows are currently deleted with the role (`onDelete: Cascade`). |
| 8 | The names `owner` and `admin` cannot be used for merchant roles (case-insensitive). |

## Data changes

```sql
ALTER TABLE roles
  ADD COLUMN merchant_id CHAR(36) NULL,
  ADD COLUMN source_role_id CHAR(36) NULL,
  DROP INDEX name,
  ADD UNIQUE KEY uq_roles_merchant_name (merchant_id, name),
  ADD UNIQUE KEY uq_roles_merchant_source (merchant_id, source_role_id),
  ADD CONSTRAINT fk_roles_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_roles_source FOREIGN KEY (source_role_id) REFERENCES roles(id) ON DELETE SET NULL;
```

Naming follows ADR-002. Existing roles become system roles automatically (`merchant_id` is NULL), so no `user_roles` rows need to move.

MySQL does not treat two `NULL` values as equal, so the unique key above does not keep system role names unique. The service and the seed have to enforce that.

### Changing a system role (copy on edit)

When a merchant wants to change, say, `cashier`:

1. Create a copy with that merchant's `merchant_id` and `source_role_id` pointing to the system role.
2. In the same database transaction, move that merchant's `user_roles` rows to the copy.
3. Hide the copied system role from that merchant's role list.

A copy does not automatically receive permissions that are later added to the system role. Every migration that adds a permission to a system role must also add it to the roles whose `source_role_id` points to it (for example, the addition of `stock.read` to cashier).

### Owner permission backfill

The seeded owner has `role.read` and `role.assign`, but not `role.create`, `role.update`, or `role.delete`. Add them to the seed **and**, through SQL, to databases that already run.

## API changes

**Scoping (`rbac/rbac.service.ts`, `rbac/rbac.controller.ts`)**

- `findAllRoles`, `findOneRole`, and the duplicate name checks: limit to `merchant_id IS NULL OR merchant_id = <from JWT>`. Combine this with the `search` filter using `AND`, because `search` already uses `OR`.
- `assignRoleToUser`: reject a `role_id` that belongs to another merchant, and apply rules 2, 5, and 6.
- `getUserRoles`: limit to users of the calling merchant and restore `@RequirePermission`. **This hole exists today** and should be fixed first, without waiting for this ADR.
- New merchant endpoints: create, update, and delete roles, and set their permissions.
- `/admin/roles` uses the same service. It manages system roles only and stays protected by `AdminGuard`.
- `admin/users/admin-users.service.ts` (`assignRole`): a merchant role can only be assigned to a user of the same merchant.

**Owner checks**

The owner is currently recognized by name. Change this to `name = 'owner'` **and** `merchant_id IS NULL`:

- `common/guards/permission.guard.ts`
- `transactions/transactions.service.ts`
- `shifts/shifts.service.ts`
- `auth/auth.service.ts` (registration: `findFirst` must pick the system role)

The clients (`apps/merchant/src/helpers/auth.ts`, `apps/mobile/src/modules/shift/pages/Shift.tsx`) also check for the name `owner`. Both stay safe without changes because the name is reserved (rule 8), so installed mobile apps keep working.

## UI changes

- **Merchant web:** a role management page (list, create, edit permissions, delete), with permissions grouped by module.
- `AssignOutletModal.vue` in merchant and admin: show only the roles that can be assigned.
- **Mobile:** no change. Permissions already come from the login data.

## Phases

1. Fix `getUserRoles` (separately, right away).
2. Schema migration and owner permission backfill.
3. API scoping, owner checks, rules 1–8, and their tests.
4. Role management page on the web.

### Minimum tests

- Merchant A cannot read, edit, or assign merchant B's roles.
- A user cannot grant a permission they do not hold, by editing a role or by assigning one.
- A merchant cannot assign `admin`, create a role named `owner`, or revoke the last owner.
- Copying a system role does not change the permissions of other merchants' users.

## Consequences

**Positive:** each merchant can set access to match how it works, and existing roles need no data migration.

**Negative:** every role query must be scoped, new permissions must also be added to role copies, and customer support has to check each merchant's roles.

## Rejected alternatives

- **Extra permissions per user:** hard to audit and not reusable.
- **Copying all system roles to every merchant at registration:** needs a large data migration, and every new permission has to be pushed to all merchants.
