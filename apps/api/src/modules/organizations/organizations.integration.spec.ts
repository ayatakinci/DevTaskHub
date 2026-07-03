/**
 * Integration tests for OrganizationsService.
 *
 * Tests run against a real PostgreSQL database (devtaskhub_test).
 * Key assertions: FK constraints, membership records, cross-tenant isolation.
 *
 * Prerequisites:
 *   docker compose up -d postgres
 *   npm run test:integration --workspace=apps/api
 */
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { OrganizationsService } from './organizations.service';
import { AuthService } from '../auth/auth.service';
import { Organization } from '../../database/entities/organization.entity';
import { OrganizationMember, MemberRole } from '../../database/entities/organization-member.entity';
import { User } from '../../database/entities/user.entity';
import { RefreshToken } from '../../database/entities/refresh-token.entity';
import { integrationDbModule, truncateAll } from '../../test/integration/db-helper';

const testConfigService = {
  get: (key: string) =>
    ({ 'jwt.accessSecret': 'int-test-secret', 'jwt.accessExpiresIn': '15m' }[key]),
};

describe('OrganizationsService — integration', () => {
  let module: TestingModule;
  let orgService: OrganizationsService;
  let authService: AuthService;
  let ds: DataSource;

  let counter = 0;
  function nextEmail() {
    return `user-${++counter}@int.test`;
  }

  /** Registers a fresh user and returns their ID. */
  async function createUser(email = nextEmail()) {
    const { user } = await authService.register({
      email,
      password: 'pw123456',
      firstName: 'Test',
      lastName: 'User',
    });
    return user.id;
  }

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        integrationDbModule(),
        TypeOrmModule.forFeature([Organization, OrganizationMember, User, RefreshToken]),
        JwtModule.register({
          secret: 'int-test-secret',
          signOptions: { expiresIn: '15m' },
        }),
      ],
      providers: [
        OrganizationsService,
        AuthService,
        { provide: ConfigService, useValue: testConfigService },
      ],
    }).compile();

    orgService = module.get(OrganizationsService);
    authService = module.get(AuthService);
    ds = module.get(DataSource);
  });

  beforeEach(() => truncateAll(ds));
  afterAll(() => module.close());

  // ── create ──────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('persists the org row and adds creator as OWNER in organization_members', async () => {
      const userId = await createUser();
      await orgService.create(userId, { name: 'Acme', slug: 'acme' });

      const [orgRow] = await ds.query<{ id: string }[]>(
        `SELECT id FROM organizations WHERE slug = 'acme'`,
      );
      expect(orgRow).toBeDefined();

      const [memberRow] = await ds.query<{ role: string }[]>(
        `SELECT role FROM organization_members
         WHERE organization_id = $1 AND user_id = $2`,
        [orgRow.id, userId],
      );
      expect(memberRow.role).toBe(MemberRole.OWNER);
    });

    it('throws ConflictException when slug already exists (real unique index on DB)', async () => {
      const userId = await createUser();
      await orgService.create(userId, { name: 'First', slug: 'taken-slug' });

      await expect(
        orgService.create(userId, { name: 'Second', slug: 'taken-slug' }),
      ).rejects.toThrow(ConflictException);
    });

    it('different users can each create their own org without conflict', async () => {
      const userA = await createUser();
      const userB = await createUser();

      await orgService.create(userA, { name: 'OrgA', slug: 'org-a' });
      await orgService.create(userB, { name: 'OrgB', slug: 'org-b' });

      const rows = await ds.query<{ slug: string }[]>(
        `SELECT slug FROM organizations ORDER BY slug`,
      );
      expect(rows.map((r) => r.slug)).toEqual(['org-a', 'org-b']);
    });
  });

  // ── findOne ─────────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('returns the org with members relation loaded from DB', async () => {
      const userId = await createUser();
      const created = await orgService.create(userId, { name: 'WithMembers', slug: 'with-members' });

      const found = await orgService.findOne(created.id);

      expect(found.slug).toBe('with-members');
      expect(found.members).toHaveLength(1);
      expect(found.members[0].userId).toBe(userId);
      expect(found.members[0].role).toBe(MemberRole.OWNER);
    });
  });

  // ── findMyOrganizations ──────────────────────────────────────────────────────

  describe('findMyOrganizations', () => {
    it('returns only orgs the user belongs to (not orgs of other users)', async () => {
      const userA = await createUser();
      const userB = await createUser();
      await orgService.create(userA, { name: 'A Org', slug: 'a-org' });
      await orgService.create(userB, { name: 'B Org', slug: 'b-org' });

      const myOrgs = await orgService.findMyOrganizations(userA);

      expect(myOrgs).toHaveLength(1);
      expect(myOrgs[0].slug).toBe('a-org');
    });

    it('returns all orgs when user is a member of multiple', async () => {
      const ownerA = await createUser();
      const ownerB = await createUser();
      const sharedUser = await createUser();

      const orgA = await orgService.create(ownerA, { name: 'Org A', slug: 'shared-a' });
      const orgB = await orgService.create(ownerB, { name: 'Org B', slug: 'shared-b' });

      // Add sharedUser to both orgs directly via DB
      await ds.manager.save(OrganizationMember, {
        organizationId: orgA.id,
        userId: sharedUser,
        role: MemberRole.MEMBER,
      });
      await ds.manager.save(OrganizationMember, {
        organizationId: orgB.id,
        userId: sharedUser,
        role: MemberRole.MEMBER,
      });

      const myOrgs = await orgService.findMyOrganizations(sharedUser);
      expect(myOrgs).toHaveLength(2);
    });

    it('returns empty array when user has no memberships', async () => {
      const userId = await createUser();
      const myOrgs = await orgService.findMyOrganizations(userId);
      expect(myOrgs).toHaveLength(0);
    });
  });

  // ── inviteMember ─────────────────────────────────────────────────────────────

  describe('inviteMember', () => {
    it('OWNER can invite — returns confirmation message', async () => {
      const ownerId = await createUser();
      const org = await orgService.create(ownerId, { name: 'InviteOrg', slug: 'invite-org' });

      const result = await orgService.inviteMember(
        org.id,
        'invitee@int.test',
        MemberRole.MEMBER,
        ownerId,
      );
      expect(result.message).toMatch(/invitation sent/i);
    });

    it('MEMBER cannot invite (ForbiddenException)', async () => {
      const ownerId = await createUser();
      const memberId = await createUser();
      const org = await orgService.create(ownerId, { name: 'ForbidInvite', slug: 'forbid-invite' });

      await ds.manager.save(OrganizationMember, {
        organizationId: org.id,
        userId: memberId,
        role: MemberRole.MEMBER,
      });

      await expect(
        orgService.inviteMember(org.id, 'target@int.test', MemberRole.MEMBER, memberId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ── removeMember ─────────────────────────────────────────────────────────────

  describe('removeMember', () => {
    it('OWNER removes a member — row is deleted from organization_members', async () => {
      const ownerId = await createUser();
      const memberId = await createUser();
      const org = await orgService.create(ownerId, { name: 'RemoveOrg', slug: 'remove-org' });

      const saved = await ds.manager.save(OrganizationMember, {
        organizationId: org.id,
        userId: memberId,
        role: MemberRole.MEMBER,
      });

      await orgService.removeMember(org.id, saved.id, ownerId);

      const remaining = await ds.query<{ id: string }[]>(
        `SELECT id FROM organization_members WHERE organization_id = $1`,
        [org.id],
      );
      // Only the OWNER's row should remain
      expect(remaining).toHaveLength(1);
    });

    it('MEMBER cannot remove another member (ForbiddenException)', async () => {
      const ownerId = await createUser();
      const member1Id = await createUser();
      const member2Id = await createUser();
      const org = await orgService.create(ownerId, { name: 'ForbidRemove', slug: 'forbid-remove' });

      await ds.manager.save(OrganizationMember, {
        organizationId: org.id,
        userId: member1Id,
        role: MemberRole.MEMBER,
      });
      const target = await ds.manager.save(OrganizationMember, {
        organizationId: org.id,
        userId: member2Id,
        role: MemberRole.MEMBER,
      });

      await expect(
        orgService.removeMember(org.id, target.id, member1Id),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ── updateMemberRole ──────────────────────────────────────────────────────────

  describe('updateMemberRole', () => {
    it('OWNER promotes a MEMBER to ADMIN — role updated in DB', async () => {
      const ownerId = await createUser();
      const memberId = await createUser();
      const org = await orgService.create(ownerId, { name: 'PromoteOrg', slug: 'promote-org' });

      const membership = await ds.manager.save(OrganizationMember, {
        organizationId: org.id,
        userId: memberId,
        role: MemberRole.MEMBER,
      });

      await orgService.updateMemberRole(org.id, membership.id, MemberRole.ADMIN, ownerId);

      const [updated] = await ds.query<{ role: string }[]>(
        `SELECT role FROM organization_members WHERE id = $1`,
        [membership.id],
      );
      expect(updated.role).toBe(MemberRole.ADMIN);
    });

    it('non-OWNER cannot change roles (ForbiddenException)', async () => {
      const ownerId = await createUser();
      const adminId = await createUser();
      const memberId = await createUser();
      const org = await orgService.create(ownerId, { name: 'RoleForbid', slug: 'role-forbid' });

      await ds.manager.save(OrganizationMember, {
        organizationId: org.id,
        userId: adminId,
        role: MemberRole.ADMIN,
      });
      const target = await ds.manager.save(OrganizationMember, {
        organizationId: org.id,
        userId: memberId,
        role: MemberRole.MEMBER,
      });

      // ADMIN tries to promote but only OWNER is allowed
      await expect(
        orgService.updateMemberRole(org.id, target.id, MemberRole.ADMIN, adminId),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
