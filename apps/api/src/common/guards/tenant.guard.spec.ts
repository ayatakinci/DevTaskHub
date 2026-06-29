import { Test } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TenantGuard } from './tenant.guard';
import { OrganizationMember, MemberRole } from '../../database/entities/organization-member.entity';
import { Organization } from '../../database/entities/organization.entity';
import { Workspace } from '../../database/entities/workspace.entity';

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeContext(params: Record<string, string>, userId: string): ExecutionContext {
  const req = { params, user: { id: userId }, membership: null, organizationId: null };
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('TenantGuard — tenant isolation', () => {
  let guard: TenantGuard;
  let memberRepo: { findOne: jest.Mock };
  let orgRepo: { findOne: jest.Mock };
  let workspaceRepo: { findOne: jest.Mock };

  beforeEach(async () => {
    memberRepo = { findOne: jest.fn() };
    orgRepo = { findOne: jest.fn() };
    workspaceRepo = { findOne: jest.fn() };

    const module = await Test.createTestingModule({
      providers: [
        TenantGuard,
        { provide: getRepositoryToken(OrganizationMember), useValue: memberRepo },
        { provide: getRepositoryToken(Organization), useValue: orgRepo },
        { provide: getRepositoryToken(Workspace), useValue: workspaceRepo },
      ],
    }).compile();

    guard = module.get(TenantGuard);
  });

  it('allows access when user is a member of the organization', async () => {
    memberRepo.findOne.mockResolvedValue({
      organizationId: 'org-1',
      userId: 'user-1',
      role: MemberRole.MEMBER,
    });

    const ctx = makeContext({ organizationId: 'org-1' }, 'user-1');
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('blocks cross-tenant access — user is NOT a member', async () => {
    memberRepo.findOne.mockResolvedValue(null); // user-2 not in org-1

    const ctx = makeContext({ organizationId: 'org-1' }, 'user-2');
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('attaches membership role to request for downstream guards', async () => {
    const membership = { organizationId: 'org-1', userId: 'user-1', role: MemberRole.ADMIN };
    memberRepo.findOne.mockResolvedValue(membership);

    const req: any = { params: { organizationId: 'org-1' }, user: { id: 'user-1' } };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;

    await guard.canActivate(ctx);
    expect(req.membership).toEqual(membership);
    expect(req.organizationId).toBe('org-1');
  });

  it('resolves org from workspaceId param (indirect tenant lookup)', async () => {
    workspaceRepo.findOne.mockResolvedValue({ organizationId: 'org-1' });
    memberRepo.findOne.mockResolvedValue({ role: MemberRole.MEMBER });

    const ctx = makeContext({ workspaceId: 'ws-1' }, 'user-1');
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(workspaceRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'ws-1' } }),
    );
  });

  it('throws NotFoundException when workspaceId does not exist', async () => {
    workspaceRepo.findOne.mockResolvedValue(null);

    const ctx = makeContext({ workspaceId: 'ghost-ws' }, 'user-1');
    await expect(guard.canActivate(ctx)).rejects.toThrow(NotFoundException);
  });

  it('skips check when route has no tenant param (public endpoints)', async () => {
    const ctx = makeContext({}, 'user-1'); // no org/workspace params
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(memberRepo.findOne).not.toHaveBeenCalled();
  });
});
