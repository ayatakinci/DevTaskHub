import {
  Entity,
  Column,
  ManyToOne,
  OneToMany,
  ManyToMany,
  JoinColumn,
  JoinTable,
  Index,
} from 'typeorm';
import { BaseEntity } from './base.entity';
import { Project } from './project.entity';
import { User } from './user.entity';
import { Comment } from './comment.entity';
import { Label } from './label.entity';
import { TaskDependency } from './task-dependency.entity';
import { FileAttachment } from './file-attachment.entity';

export enum TaskStatus {
  BACKLOG = 'backlog',
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  IN_REVIEW = 'in_review',
  DONE = 'done',
  CANCELLED = 'cancelled',
}

export enum TaskPriority {
  URGENT = 'urgent',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  NONE = 'none',
}

@Entity('tasks')
@Index(['projectId', 'status'])
@Index(['assigneeId'])
export class Task extends BaseEntity {
  @Column({ name: 'project_id' })
  projectId: string;

  @Column({ name: 'assignee_id', nullable: true })
  assigneeId: string;

  @Column({ name: 'reporter_id' })
  reporterId: string;

  @Column({ length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: TaskStatus,
    default: TaskStatus.BACKLOG,
  })
  status: TaskStatus;

  @Column({
    type: 'enum',
    enum: TaskPriority,
    default: TaskPriority.NONE,
  })
  priority: TaskPriority;

  @Column({ name: 'due_date', type: 'timestamptz', nullable: true })
  dueDate: Date;

  @Column({ type: 'integer', nullable: true })
  estimate: number;

  // Float position allows insertion between items without reindexing
  @Column({ type: 'float', default: 0 })
  position: number;

  @Column({ name: 'sequence_number', type: 'integer' })
  sequenceNumber: number;

  @ManyToOne(() => Project, (p) => p.tasks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ManyToOne(() => User, (u) => u.assignedTasks, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignee_id' })
  assignee: User;

  @ManyToOne(() => User, (u) => u.reportedTasks, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reporter_id' })
  reporter: User;

  @OneToMany(() => Comment, (c) => c.task)
  comments: Comment[];

  @OneToMany(() => FileAttachment, (f) => f.task)
  attachments: FileAttachment[];

  // DSA: adjacency list for dependency DAG
  @OneToMany(() => TaskDependency, (d) => d.task)
  dependencies: TaskDependency[];

  @OneToMany(() => TaskDependency, (d) => d.dependsOn)
  dependents: TaskDependency[];

  @ManyToMany(() => Label, (l) => l.tasks)
  @JoinTable({
    name: 'task_labels',
    joinColumn: { name: 'task_id' },
    inverseJoinColumn: { name: 'label_id' },
  })
  labels: Label[];
}
