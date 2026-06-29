import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import { PartnerInvite } from '../../database/entities/partner-invite.entity';
import { User } from '../../database/entities/user.entity';
import {
  OrganizationMember,
  MemberRole,
} from '../../database/entities/organization-member.entity';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class PartnerInvitesService {
  constructor(
    @InjectRepository(PartnerInvite) private inviteRepo: Repository<PartnerInvite>,
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(OrganizationMember) private memberRepo: Repository<OrganizationMember>,
    private authService: AuthService,
  ) {}

  async createInvite(
    orgId: string,
    projectId: string,
    email: string,
    invitedById: string,
  ): Promise<{ token: string; inviteUrl: string }> {
    await this.assertAdminOrOwner(orgId, invitedById);

    const token = randomBytes(48).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7-day invite link

    await this.inviteRepo.save(
      this.inviteRepo.create({ organizationId: orgId, projectId, email, invitedById, token, expiresAt }),
    );

    const inviteUrl = `${process.env.PARTNER_PORTAL_URL ?? 'http://localhost:3002'}/accept-invite/${token}`;
    return { token, inviteUrl };
  }

  /**
   * Called from the partner portal when a partner clicks their invite link.
   * Creates a user account (or finds existing), adds them as a Partner member,
   * and returns an access token scoped to their org+project.
   */
  async acceptInvite(
    token: string,
    password: string,
    firstName: string,
    lastName: string,
  ) {
    const invite = await this.inviteRepo.findOne({
      where: { token, isRevoked: false },
    });

    if (!invite) throw new NotFoundException('Invite not found or already used');
    if (invite.expiresAt < new Date()) throw new BadRequestException('Invite has expired');
    if (invite.acceptedAt) throw new BadRequestException('Invite has already been accepted');

    let user = await this.userRepo.findOne({ where: { email: invite.email } });
    if (!user) {
      const result = await this.authService.register({
        email: invite.email,
        password,
        firstName,
        lastName,
      });
      user = await this.userRepo.findOne({ where: { email: invite.email } });
    }

    // Grant partner role in the organization (idempotent)
    const existing = await this.memberRepo.findOne({
      where: { organizationId: invite.organizationId, userId: user.id },
    });
    if (!existing) {
      await this.memberRepo.save(
        this.memberRepo.create({
          organizationId: invite.organizationId,
          userId: user.id,
          role: MemberRole.PARTNER,
        }),
      );
    }

    // Mark invite as accepted
    invite.acceptedAt = new Date();
    await this.inviteRepo.save(invite);

    const tokens = await this.authService.login({ email: invite.email, password });
    return {
      ...tokens,
      scope: { organizationId: invite.organizationId, projectId: invite.projectId },
    };
  }

  async listForOrg(orgId: string, requesterId: string) {
    await this.assertAdminOrOwner(orgId, requesterId);
    return this.inviteRepo.find({
      where: { organizationId: orgId },
      relations: ['invitedBy'],
      order: { createdAt: 'DESC' },
    });
  }

  async revokeInvite(id: string, requesterId: string): Promise<void> {
    const invite = await this.inviteRepo.findOne({ where: { id } });
    if (!invite) throw new NotFoundException('Invite not found');
    await this.assertAdminOrOwner(invite.organizationId, requesterId);
    invite.isRevoked = true;
    await this.inviteRepo.save(invite);
  }

  private async assertAdminOrOwner(orgId: string, userId: string): Promise<void> {
    const member = await this.memberRepo.findOne({ where: { organizationId: orgId, userId } });
    if (!member || ![MemberRole.OWNER, MemberRole.ADMIN].includes(member.role)) {
      throw new ForbiddenException('Only owners and admins can manage partner invites');
    }
  }
}
