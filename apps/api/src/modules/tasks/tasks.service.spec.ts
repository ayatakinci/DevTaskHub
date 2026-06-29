import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { TaskDependencyService } from './task-dependency.service';
import { Task, TaskStatus, TaskPriority } from '../../database/entities/task.entity';

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    projectId: 'project-1',
    reporterId: 'user-1',
    title: 'Test task',
    description: null,
    status: TaskStatus.BACKLOG,
    priority: TaskPriority.NONE,
    dueDate: null,
    estimate: null,
    position: 1,
    sequenceNumber: 1,
    assigneeId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Task;
}

function makeRepoMock() {
  return {
    findOne: jest.fn(),
    find: jest.fn(),
    count: jest.fn(),
    create: jest.fn((dto) => ({ ...dto })),
    save: jest.fn(async (e) => e),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('TasksService', () => {
  let service: TasksService;
  let taskRepo: ReturnType<typeof makeRepoMock>;
  let dependencyService: { addDependencies: jest.Mock; validateCanComplete: jest.Mock; getExecutionOrder: jest.Mock };

  beforeEach(async () => {
    taskRepo = makeRepoMock();
    dependencyService = {
      addDependencies: jest.fn(),
      validateCanComplete: jest.fn(),
      getExecutionOrder: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: getRepositoryToken(Task), useValue: taskRepo },
        { provide: TaskDependencyService, useValue: dependencyService },
      ],
    }).compile();

    service = module.get(TasksService);
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('saves task with correct projectId and reporterId', async () => {
      taskRepo.count.mockResolvedValue(5);
      taskRepo.save.mockResolvedValue(makeTask({ id: 'new-task' }));
      taskRepo.findOne.mockResolvedValue(makeTask({ id: 'new-task' }));

      await service.create('project-1', 'user-1', {
        title: 'New task',
        status: TaskStatus.TODO,
        priority: TaskPriority.HIGH,
      });

      expect(taskRepo.save).toHaveBeenCalled();
      const saved = taskRepo.create.mock.calls[0][0];
      expect(saved.projectId).toBe('project-1');
      expect(saved.reporterId).toBe('user-1');
      expect(saved.sequenceNumber).toBe(6); // count + 1
    });

    it('adds dependencies when dependsOnIds provided', async () => {
      taskRepo.count.mockResolvedValue(0);
      taskRepo.save.mockResolvedValue(makeTask());
      taskRepo.findOne.mockResolvedValue(makeTask());

      await service.create('project-1', 'user-1', {
        title: 'Task with deps',
        dependsOnIds: ['dep-1', 'dep-2'],
      });

      expect(dependencyService.addDependencies).toHaveBeenCalledWith('task-1', ['dep-1', 'dep-2']);
    });
  });

  // ── findOne ───────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('returns the task when found', async () => {
      const task = makeTask();
      taskRepo.findOne.mockResolvedValue(task);
      expect(await service.findOne('task-1')).toEqual(task);
    });

    it('throws NotFoundException when task does not exist', async () => {
      taskRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('validates DAG when marking task as done', async () => {
      const task = makeTask({ status: TaskStatus.IN_PROGRESS });
      taskRepo.findOne.mockResolvedValue(task);
      taskRepo.save.mockResolvedValue({ ...task, status: TaskStatus.DONE });

      await service.update('task-1', { status: TaskStatus.DONE });

      expect(dependencyService.validateCanComplete).toHaveBeenCalledWith('task-1');
    });

    it('does NOT validate DAG when changing to non-done status', async () => {
      const task = makeTask({ status: TaskStatus.BACKLOG });
      taskRepo.findOne.mockResolvedValue(task);
      taskRepo.save.mockResolvedValue(task);

      await service.update('task-1', { status: TaskStatus.IN_PROGRESS });

      expect(dependencyService.validateCanComplete).not.toHaveBeenCalled();
    });

    it('updates title when provided', async () => {
      const task = makeTask();
      taskRepo.findOne.mockResolvedValue(task);
      taskRepo.save.mockImplementation(async (t) => t);

      const result = await service.update('task-1', { title: 'Updated title' });
      expect(result.title).toBe('Updated title');
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────

  describe('remove', () => {
    it('calls repo.remove with the found task', async () => {
      const task = makeTask();
      taskRepo.findOne.mockResolvedValue(task);

      await service.remove('task-1');

      expect(taskRepo.remove).toHaveBeenCalledWith(task);
    });

    it('throws NotFoundException for unknown task', async () => {
      taskRepo.findOne.mockResolvedValue(null);
      await expect(service.remove('ghost')).rejects.toThrow(NotFoundException);
    });
  });
});
