import { Test } from '@nestjs/testing';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OrganizationsService } from './organizations.service';
import { Organization } from '../../database/entities/organization.entity';
import { OrganizationMember, MemberRole } from '../../database/entities/organization-member.entity';

function makeOrg(overrides: Partial<Organization> = {}): Organization {
  return { id: 'org-1', name: 'Acme', slug: 'acme', createdAt: new Date(), updatedAt: new Date(), ...overrides } as Organization;
}

function makeMember(role: MemberRole = MemberRole.MEMBER): OrganizationMember {
  return { id: 'mem-1', organizationId: 'org-1', userId: 'user-1', role } as OrganizationMember;
}

function makeOrgRepo() {
  return {
    findOne: jest.fn(),
    findOneOrFail: jest.fn(),
    create: jest.fn((dto) => dto),
    save: jest.fn(async (e) => ({ id: 'org-1', ...e })),
    createQueryBuilder: jest.fn().mockReturnValue({
      innerJoin: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    }),
  };
}

function makeMemberRepo() {
  return {
    findOne: jest.fn(),
    create: jest.fn((dto) => dto),
    save: jest.fn(async (e) => e),
    update: jest.fn(),
    delete: jest.fn(),
  };
}

describe('OrganizationsService', () => {
  let service: OrganizationsService;
  let orgRepo: ReturnType<typeof makeOrgRepo>;
  let memberRepo: ReturnType<typeof makeMemberRepo>;

  beforeEach(async () => {
    orgRepo = makeOrgRepo();
    memberRepo = makeMemberRepo();

    const module = await Test.createTestingModule({
      providers: [
        OrganizationsService,
        { provide: getRepositoryToken(Organization), useValue: orgRepo },
        { provide: getRepositoryToken(OrganizationMember), useValue: memberRepo },
      ],
    }).compile();

    service = module.get(OrganizationsService);
  });

  describe('create', () => {
    it('creates org and adds creator as OWNER', async () => {
      orgRepo.findOne.mockResolvedValue(null);
      orgRepo.save.mockResolvedValue(makeOrg());

      await service.create('user-1', { name: 'Acme', slug: 'acme' });

      expect(orgRepo.save).toHaveBeenCalled();
      const memberSaved = memberRepo.create.mock.calls[0][0];
      expect(memberSaved.role).toBe(MemberRole.OWNER);
      expect(memberSaved.userId).toBe('user-1');
    });

    it('throws ConflictException when slug is already taken', async () => {
      orgRepo.findOne.mockResolvedValue(makeOrg());

      await expect(
        service.create('user-1', { name: 'Acme', slug: 'acme' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne', () => {
    it('returns the org with members and workspaces when found', async () => {
      const org = makeOrg();
      orgRepo.findOne.mockResolvedValue(org);
      const result = await service.findOne('org-1');
      expect(result).toEqual(org);
    });

    it('throws NotFoundException for unknown org', async () => {
      orgRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findMyOrganizations', () => {
    it('returns orgs the user is a member of', async () => {
      const orgs = [makeOrg()];
      orgRepo.createQueryBuilder().getMany.mockResolvedValue(orgs);
      const result = await service.findMyOrganizations('user-1');
      expect(result).toEqual(orgs);
    });

    it('returns empty array when user has no orgs', async () => {
      orgRepo.createQueryBuilder().getMany.mockResolvedValue([]);
      const result = await service.findMyOrganizations('user-1');
      expect(result).toHaveLength(0);
    });
  });

  describe('inviteMember', () => {
    it('allows OWNER to send an invite', async () => {
      memberRepo.findOne.mockResolvedValue(makeMember(MemberRole.OWNER));
      const result = await service.inviteMember('org-1', 'new@example.com', MemberRole.MEMBER, 'user-1');
      expect(result.message).toMatch(/invitation sent/i);
    });

    it('allows ADMIN to send an invite', async () => {
      memberRepo.findOne.mockResolvedValue(makeMember(MemberRole.ADMIN));
      const result = await service.inviteMember('org-1', 'new@example.com', MemberRole.MEMBER, 'user-1');
      expect(result.message).toMatch(/invitation sent/i);
    });

    it('throws ForbiddenException when a MEMBER tries to invite', async () => {
      memberRepo.findOne.mockResolvedValue(makeMember(MemberRole.MEMBER));
      await expect(
        service.inviteMember('org-1', 'new@example.com', MemberRole.MEMBER, 'user-1'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('updateMemberRole', () => {
    it('allows OWNER to change a member role', async () => {
      memberRepo.findOne.mockResolvedValue(makeMember(MemberRole.OWNER));
      await service.updateMemberRole('org-1', 'mem-1', MemberRole.ADMIN, 'user-1');
      expect(memberRepo.update).toHaveBeenCalledWith(
        { id: 'mem-1', organizationId: 'org-1' },
        { role: MemberRole.ADMIN },
      );
    });

    it('throws ForbiddenException when ADMIN tries to change role (OWNER only)', async () => {
      memberRepo.findOne.mockResolvedValue(makeMember(MemberRole.ADMIN));
      await expect(
        service.updateMemberRole('org-1', 'mem-1', MemberRole.MEMBER, 'user-1'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('removeMember', () => {
    it('allows OWNER to remove a member', async () => {
      memberRepo.findOne.mockResolvedValue(makeMember(MemberRole.OWNER));
      await service.removeMember('org-1', 'mem-1', 'user-1');
      expect(memberRepo.delete).toHaveBeenCalledWith({ id: 'mem-1', organizationId: 'org-1' });
    });

    it('throws ForbiddenException when MEMBER tries to remove another member', async () => {
      memberRepo.findOne.mockResolvedValue(makeMember(MemberRole.MEMBER));
      await expect(
        service.removeMember('org-1', 'mem-1', 'user-1'),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
