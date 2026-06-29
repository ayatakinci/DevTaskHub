import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Organization } from '../../database/entities/organization.entity';
import {
  OrganizationMember,
  MemberRole,
} from '../../database/entities/organization-member.entity';
import { CreateOrganizationDto } from './dto/create-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectRepository(Organization) private orgRepo: Repository<Organization>,
    @InjectRepository(OrganizationMember)
    private memberRepo: Repository<OrganizationMember>,
  ) {}

  async create(userId: string, dto: CreateOrganizationDto): Promise<Organization> {
    const exists = await this.orgRepo.findOne({ where: { slug: dto.slug } });
    if (exists) throw new ConflictException(`Slug '${dto.slug}' is already taken`);

    const org = await this.orgRepo.save(this.orgRepo.create(dto));
    await this.memberRepo.save(
      this.memberRepo.create({ organizationId: org.id, userId, role: MemberRole.OWNER }),
    );
    return org;
  }

  async findMyOrganizations(userId: string): Promise<Organization[]> {
    return this.orgRepo
      .createQueryBuilder('org')
      .innerJoin('org.members', 'member', 'member.user_id = :userId', { userId })
      .getMany();
  }

  async findOne(id: string): Promise<Organization> {
    const org = await this.orgRepo.findOne({ where: { id }, relations: ['members', 'workspaces'] });
    if (!org) throw new NotFoundException(`Organization ${id} not found`);
    return org;
  }

  async inviteMember(orgId: string, inviteeEmail: string, role: MemberRole, requesterId: string) {
    await this.assertRole(orgId, requesterId, [MemberRole.OWNER, MemberRole.ADMIN]);
    // In full impl: send invitation email with token. Placeholder response here.
    return { message: `Invitation sent to ${inviteeEmail}` };
  }

  async updateMemberRole(
    orgId: string,
    memberId: string,
    role: MemberRole,
    requesterId: string,
  ) {
    await this.assertRole(orgId, requesterId, [MemberRole.OWNER]);
    await this.memberRepo.update({ id: memberId, organizationId: orgId }, { role });
  }

  async removeMember(orgId: string, memberId: string, requesterId: string) {
    await this.assertRole(orgId, requesterId, [MemberRole.OWNER, MemberRole.ADMIN]);
    await this.memberRepo.delete({ id: memberId, organizationId: orgId });
  }

  private async assertRole(
    orgId: string,
    userId: string,
    allowedRoles: MemberRole[],
  ): Promise<void> {
    const membership = await this.memberRepo.findOne({
      where: { organizationId: orgId, userId },
    });
    if (!membership || !allowedRoles.includes(membership.role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
  }
}
