import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Task, TaskStatus } from '../../database/entities/task.entity';
import { Project } from '../../database/entities/project.entity';

export interface WorkspaceStats {
  tasksByStatus: Record<TaskStatus, number>;
  totalTasks: number;
  overdueCount: number;
  completedThisWeek: number;
  completedThisMonth: number;
  openByPriority: { urgent: number; high: number; medium: number; low: number };
  projectSummaries: { projectId: string; name: string; key: string; openCount: number; doneCount: number }[];
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Task) private taskRepo: Repository<Task>,
    @InjectRepository(Project) private projectRepo: Repository<Project>,
  ) {}

  async getWorkspaceStats(workspaceId: string): Promise<WorkspaceStats> {
    const projects = await this.projectRepo.find({ where: { workspaceId } });
    const projectIds = projects.map((p) => p.id);

    if (projectIds.length === 0) {
      return this.emptyStats();
    }

    const allTasks = await this.taskRepo
      .createQueryBuilder('task')
      .where('task.project_id IN (:...projectIds)', { projectIds })
      .getMany();

    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const tasksByStatus = this.countByStatus(allTasks);

    const overdueCount = allTasks.filter(
      (t) =>
        t.dueDate &&
        t.dueDate < now &&
        t.status !== TaskStatus.DONE &&
        t.status !== TaskStatus.CANCELLED,
    ).length;

    const completedThisWeek = allTasks.filter(
      (t) => t.status === TaskStatus.DONE && t.updatedAt >= weekStart,
    ).length;

    const completedThisMonth = allTasks.filter(
      (t) => t.status === TaskStatus.DONE && t.updatedAt >= monthStart,
    ).length;

    const openTasks = allTasks.filter(
      (t) => t.status !== TaskStatus.DONE && t.status !== TaskStatus.CANCELLED,
    );

    const openByPriority = {
      urgent: openTasks.filter((t) => t.priority === 'urgent').length,
      high: openTasks.filter((t) => t.priority === 'high').length,
      medium: openTasks.filter((t) => t.priority === 'medium').length,
      low: openTasks.filter((t) => t.priority === 'low').length,
    };

    const tasksByProject = new Map<string, Task[]>();
    for (const task of allTasks) {
      if (!tasksByProject.has(task.projectId)) tasksByProject.set(task.projectId, []);
      tasksByProject.get(task.projectId).push(task);
    }

    const projectSummaries = projects.map((p) => {
      const tasks = tasksByProject.get(p.id) ?? [];
      return {
        projectId: p.id,
        name: p.name,
        key: p.key,
        openCount: tasks.filter(
          (t) => t.status !== TaskStatus.DONE && t.status !== TaskStatus.CANCELLED,
        ).length,
        doneCount: tasks.filter((t) => t.status === TaskStatus.DONE).length,
      };
    });

    return {
      tasksByStatus,
      totalTasks: allTasks.length,
      overdueCount,
      completedThisWeek,
      completedThisMonth,
      openByPriority,
      projectSummaries,
    };
  }

  private countByStatus(tasks: Task[]): Record<TaskStatus, number> {
    const counts = {} as Record<TaskStatus, number>;
    for (const status of Object.values(TaskStatus)) counts[status] = 0;
    for (const t of tasks) counts[t.status]++;
    return counts;
  }

  private emptyStats(): WorkspaceStats {
    const tasksByStatus = {} as Record<TaskStatus, number>;
    for (const s of Object.values(TaskStatus)) tasksByStatus[s] = 0;
    return {
      tasksByStatus,
      totalTasks: 0,
      overdueCount: 0,
      completedThisWeek: 0,
      completedThisMonth: 0,
      openByPriority: { urgent: 0, high: 0, medium: 0, low: 0 },
      projectSummaries: [],
    };
  }
}
