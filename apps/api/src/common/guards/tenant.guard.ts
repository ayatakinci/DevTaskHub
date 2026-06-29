import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrganizationMember } from '../../database/entities/organization-member.entity';
import { Organization } from '../../database/entities/organization.entity';
import { Workspace } from '../../database/entities/workspace.entity';

/**
 * Enforces tenant isolation by verifying the requesting user is a member of
 * the organization being accessed. Resolves the org from:
 *   1. route param `organizationId`
 *   2. route param `orgSlug` → lookup org → verify
 *   3. route param `workspaceId` → lookup workspace.organizationId → verify
 *
 * Attaches `request.membership` (role) for downstream guards/decorators.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    @InjectRepository(OrganizationMember)
    private memberRepo: Repository<OrganizationMember>,
    @InjectRepository(Organization)
    private orgRepo: Repository<Organization>,
    @InjectRepository(Workspace)
    private workspaceRepo: Repository<Workspace>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const userId: string = req.user?.id;
    if (!userId) throw new ForbiddenException('Not authenticated');

    const orgId = await this.resolveOrgId(req);
    if (!orgId) return true; // route has no tenant scope — skip

    const membership = await this.memberRepo.findOne({
      where: { organizationId: orgId, userId },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    // Attach for downstream use (e.g. RolesGuard can read req.membership.role)
    req.membership = membership;
    req.organizationId = orgId;
    return true;
  }

  private async resolveOrgId(req: Record<string, any>): Promise<string | null> {
    const params = req.params ?? {};

    if (params.organizationId) return params.organizationId;

    if (params.orgSlug) {
      const org = await this.orgRepo.findOne({ where: { slug: params.orgSlug } });
      if (!org) throw new NotFoundException('Organization not found');
      return org.id;
    }

    if (params.workspaceId) {
      const ws = await this.workspaceRepo.findOne({
        where: { id: params.workspaceId },
        select: ['organizationId'],
      });
      if (!ws) throw new NotFoundException('Workspace not found');
      return ws.organizationId;
    }

    return null;
  }
}
