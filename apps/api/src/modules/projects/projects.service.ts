import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from '../../database/entities/project.entity';
import { CreateProjectDto } from './dto/create-project.dto';

@Injectable()
export class ProjectsService {
  constructor(@InjectRepository(Project) private projectRepo: Repository<Project>) {}

  async create(workspaceId: string, createdById: string, dto: CreateProjectDto): Promise<Project> {
    const exists = await this.projectRepo.findOne({
      where: { workspaceId, key: dto.key },
    });
    if (exists) throw new ConflictException(`Key '${dto.key}' already used in this workspace`);

    return this.projectRepo.save(
      this.projectRepo.create({ workspaceId, createdById, ...dto }),
    );
  }

  async findAll(workspaceId: string): Promise<Project[]> {
    return this.projectRepo.find({
      where: { workspaceId },
      relations: ['createdBy'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.projectRepo.findOne({
      where: { id },
      relations: ['workspace', 'labels'],
    });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return project;
  }

  async archive(id: string): Promise<Project> {
    const project = await this.findOne(id);
    project.status = 'archived' as any;
    return this.projectRepo.save(project);
  }
}
