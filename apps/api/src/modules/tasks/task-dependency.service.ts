import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TaskDependency } from '../../database/entities/task-dependency.entity';
import { Task, TaskStatus } from '../../database/entities/task.entity';
import { DAG } from '../../shared/dsa/dag';

@Injectable()
export class TaskDependencyService {
  constructor(
    @InjectRepository(TaskDependency)
    private depRepo: Repository<TaskDependency>,
    @InjectRepository(Task)
    private taskRepo: Repository<Task>,
  ) {}

  /**
   * Adds dependency edges and validates no cycle is introduced.
   * Implements the Open/Closed principle: new dependency types are added
   * without changing this method's logic.
   */
  async addDependencies(taskId: string, dependsOnIds: string[]): Promise<void> {
    const projectId = (await this.taskRepo.findOne({ where: { id: taskId } }))?.projectId;
    if (!projectId) throw new BadRequestException('Task not found');

    const graph = await this.buildProjectGraph(projectId);

    for (const depId of dependsOnIds) {
      graph.addEdge(taskId, depId);
    }

    if (graph.hasCycle()) {
      throw new BadRequestException(
        'Adding these dependencies would create a circular dependency',
      );
    }

    const records = dependsOnIds.map((depId) =>
      this.depRepo.create({ taskId, dependsOnId: depId }),
    );
    await this.depRepo.save(records);
  }

  async removeDependency(taskId: string, dependsOnId: string): Promise<void> {
    await this.depRepo.delete({ taskId, dependsOnId });
  }

  /**
   * Returns ordered list of tasks that must complete before this one can start.
   * Uses BFS on the reverse graph (getBlockers).
   */
  async getBlockers(taskId: string): Promise<string[]> {
    const projectId = (await this.taskRepo.findOne({ where: { id: taskId } }))?.projectId;
    const graph = await this.buildProjectGraph(projectId);
    return graph.getBlockers(taskId);
  }

  /**
   * Before marking a task done, verify all its dependencies are resolved.
   */
  async validateCanComplete(taskId: string): Promise<void> {
    const deps = await this.depRepo.find({
      where: { taskId },
      relations: ['dependsOn'],
    });

    const blocked = deps.filter((d) => d.dependsOn.status !== TaskStatus.DONE);
    if (blocked.length > 0) {
      const titles = blocked.map((d) => `"${d.dependsOn.title}"`).join(', ');
      throw new BadRequestException(
        `Cannot complete task — the following blockers are not done: ${titles}`,
      );
    }
  }

  /** Returns topological order for all tasks in a project */
  async getExecutionOrder(projectId: string): Promise<string[]> {
    const graph = await this.buildProjectGraph(projectId);
    return graph.topologicalSort();
  }

  private async buildProjectGraph(projectId: string): Promise<DAG<string>> {
    const tasks = await this.taskRepo.find({ where: { projectId } });
    const deps = await this.depRepo
      .createQueryBuilder('d')
      .innerJoin('d.task', 't', 't.project_id = :projectId', { projectId })
      .getMany();

    const dag = new DAG<string>();
    tasks.forEach((t) => dag.addNode(t.id));
    deps.forEach((d) => dag.addEdge(d.taskId, d.dependsOnId));
    return dag;
  }
}
