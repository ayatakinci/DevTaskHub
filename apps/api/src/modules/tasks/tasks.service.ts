import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { Task, TaskStatus } from '../../database/entities/task.entity';
import { TaskDependencyService } from './task-dependency.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private taskRepo: Repository<Task>,
    private dependencyService: TaskDependencyService,
  ) {}

  async create(projectId: string, reporterId: string, dto: CreateTaskDto): Promise<Task> {
    const count = await this.taskRepo.count({ where: { projectId } });
    const task = this.taskRepo.create({
      projectId,
      reporterId,
      title: dto.title,
      description: dto.description,
      status: dto.status,
      priority: dto.priority,
      assigneeId: dto.assigneeId,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      estimate: dto.estimate,
      sequenceNumber: count + 1,
      position: count + 1,
    });
    const saved = await this.taskRepo.save(task);

    if (dto.dependsOnIds?.length) {
      await this.dependencyService.addDependencies(saved.id, dto.dependsOnIds);
    }

    return this.findOne(saved.id);
  }

  async findAll(projectId: string, query: QueryTasksDto) {
    const qb = this.taskRepo
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.assignee', 'assignee')
      .leftJoinAndSelect('task.reporter', 'reporter')
      .leftJoinAndSelect('task.labels', 'labels')
      .where('task.project_id = :projectId', { projectId });

    if (query.status) qb.andWhere('task.status = :status', { status: query.status });
    if (query.priority) qb.andWhere('task.priority = :priority', { priority: query.priority });
    if (query.assigneeId) qb.andWhere('task.assignee_id = :assigneeId', { assigneeId: query.assigneeId });
    if (query.search) {
      qb.andWhere('task.title ILIKE :search', { search: `${query.search}%` });
    }

    const [data, total] = await qb
      .orderBy('task.position', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return {
      data,
      meta: { total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) },
    };
  }

  async findOne(id: string): Promise<Task> {
    const task = await this.taskRepo.findOne({
      where: { id },
      relations: ['assignee', 'reporter', 'labels', 'comments', 'attachments', 'dependencies'],
    });
    if (!task) throw new NotFoundException(`Task ${id} not found`);
    return task;
  }

  async update(id: string, dto: UpdateTaskDto): Promise<Task> {
    const task = await this.findOne(id);

    if (dto.status === TaskStatus.DONE && task.status !== TaskStatus.DONE) {
      await this.dependencyService.validateCanComplete(id);
    }

    Object.assign(task, {
      ...(dto.title && { title: dto.title }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.status && { status: dto.status }),
      ...(dto.priority && { priority: dto.priority }),
      ...(dto.assigneeId !== undefined && { assigneeId: dto.assigneeId }),
      ...(dto.dueDate !== undefined && { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }),
      ...(dto.estimate !== undefined && { estimate: dto.estimate }),
    });

    return this.taskRepo.save(task);
  }

  async remove(id: string): Promise<void> {
    const task = await this.findOne(id);
    await this.taskRepo.remove(task);
  }

  async getExecutionOrder(projectId: string): Promise<string[]> {
    return this.dependencyService.getExecutionOrder(projectId);
  }
}
