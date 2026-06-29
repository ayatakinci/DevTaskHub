import {
  Entity,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  PrimaryGeneratedColumn,
  Column,
  Unique,
} from 'typeorm';
import { Task } from './task.entity';

export enum DependencyType {
  BLOCKS = 'blocks',       // task must be done before dependsOn can start
  RELATES_TO = 'relates_to',
  DUPLICATES = 'duplicates',
}

@Entity('task_dependencies')
@Unique(['taskId', 'dependsOnId'])
export class TaskDependency {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'task_id' })
  taskId: string;

  @Column({ name: 'depends_on_id' })
  dependsOnId: string;

  @Column({
    type: 'enum',
    enum: DependencyType,
    default: DependencyType.BLOCKS,
  })
  type: DependencyType;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Task, (t) => t.dependencies, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task: Task;

  @ManyToOne(() => Task, (t) => t.dependents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'depends_on_id' })
  dependsOn: Task;
}
