import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Workspace } from '../../database/entities/workspace.entity';
import { OrganizationMember, MemberRole } from '../../database/entities/organization-member.entity';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';

@Injectable()
export class WorkspacesService {
  constructor(
    @InjectRepository(Workspace) private workspaceRepo: Repository<Workspace>,
    @InjectRepository(OrganizationMember) private memberRepo: Repository<OrganizationMember>,
  ) {}

  async create(orgId: string, userId: string, dto: CreateWorkspaceDto): Promise<Workspace> {
    await this.assertMember(orgId, userId);

    const exists = await this.workspaceRepo.findOne({
      where: { organizationId: orgId, slug: dto.slug },
    });
    if (exists) throw new ConflictException(`Slug '${dto.slug}' already exists in this organization`);

    return this.workspaceRepo.save(
      this.workspaceRepo.create({
        organizationId: orgId,
        createdById: userId,
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
      }),
    );
  }

  async findAll(orgId: string, userId: string): Promise<Workspace[]> {
    await this.assertMember(orgId, userId);
    return this.workspaceRepo.find({
      where: { organizationId: orgId, isActive: true },
      relations: ['createdBy'],
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(orgId: string, slug: string, userId: string): Promise<Workspace> {
    await this.assertMember(orgId, userId);
    const ws = await this.workspaceRepo.findOne({
      where: { organizationId: orgId, slug },
      relations: ['projects', 'createdBy'],
    });
    if (!ws) throw new NotFoundException(`Workspace '${slug}' not found`);
    return ws;
  }

  async findById(id: string): Promise<Workspace> {
    const ws = await this.workspaceRepo.findOne({ where: { id } });
    if (!ws) throw new NotFoundException(`Workspace ${id} not found`);
    return ws;
  }

  async update(id: string, userId: string, dto: UpdateWorkspaceDto): Promise<Workspace> {
    const ws = await this.findById(id);
    await this.assertRole(ws.organizationId, userId, [MemberRole.OWNER, MemberRole.ADMIN]);
    Object.assign(ws, dto);
    return this.workspaceRepo.save(ws);
  }

  async remove(id: string, userId: string): Promise<void> {
    const ws = await this.findById(id);
    await this.assertRole(ws.organizationId, userId, [MemberRole.OWNER]);
    ws.isActive = false;
    await this.workspaceRepo.save(ws);
  }

  private async assertMember(orgId: string, userId: string): Promise<OrganizationMember> {
    const member = await this.memberRepo.findOne({ where: { organizationId: orgId, userId } });
    if (!member) throw new ForbiddenException('You are not a member of this organization');
    return member;
  }

  private async assertRole(orgId: string, userId: string, roles: MemberRole[]): Promise<void> {
    const member = await this.assertMember(orgId, userId);
    if (!roles.includes(member.role)) throw new ForbiddenException('Insufficient permissions');
  }
}
