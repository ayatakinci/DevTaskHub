import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from '../../database/entities/task.entity';
import { Project } from '../../database/entities/project.entity';
import { Trie } from '../../shared/dsa/trie';

export interface SearchResult {
  type: 'task' | 'project';
  id: string;
  title: string;
  subtitle?: string;
}

/**
 * In-memory Trie search over a workspace's tasks and projects.
 *
 * Trade-off: rebuilds the Trie on each request — acceptable for a portfolio
 * demo. Production would maintain a persistent Trie in Redis or use Postgres
 * full-text search (tsvector). The Trie here demonstrates the DSA knowledge.
 */
@Injectable()
export class SearchService {
  constructor(
    @InjectRepository(Task) private taskRepo: Repository<Task>,
    @InjectRepository(Project) private projectRepo: Repository<Project>,
  ) {}

  async search(workspaceId: string, prefix: string, limit = 10): Promise<SearchResult[]> {
    if (!prefix || prefix.trim().length < 2) return [];

    const projects = await this.projectRepo.find({ where: { workspaceId } });
    const projectIds = projects.map((p) => p.id);

    if (projectIds.length === 0) return [];

    const tasks = await this.taskRepo
      .createQueryBuilder('task')
      .where('task.project_id IN (:...projectIds)', { projectIds })
      .getMany();

    const trie = new Trie();

    // Namespace IDs to distinguish tasks from projects: "t:<id>" vs "p:<id>"
    for (const task of tasks) trie.insert(task.title, `t:${task.id}`);
    for (const project of projects) trie.insert(project.name, `p:${project.id}`);

    const ids = trie.search(prefix.trim()).slice(0, limit);

    const taskMap = new Map(tasks.map((t) => [t.id, t]));
    const projectMap = new Map(projects.map((p) => [p.id, p]));

    const results: SearchResult[] = [];
    for (const namespacedId of ids) {
      const [ns, id] = namespacedId.split(':');
      if (ns === 't' && taskMap.has(id)) {
        const task = taskMap.get(id);
        results.push({
          type: 'task',
          id: task.id,
          title: task.title,
          subtitle: task.status,
        });
      } else if (ns === 'p' && projectMap.has(id)) {
        const project = projectMap.get(id);
        results.push({
          type: 'project',
          id: project.id,
          title: project.name,
          subtitle: project.key,
        });
      }
    }

    return results;
  }
}
