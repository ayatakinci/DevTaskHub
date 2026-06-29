import { Entity, Column, ManyToOne, ManyToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Project } from './project.entity';
import { Task } from './task.entity';

@Entity('labels')
export class Label extends BaseEntity {
  @Column({ name: 'project_id' })
  projectId: string;

  @Column({ length: 60 })
  name: string;

  @Column({ length: 7, default: '#6366f1' })
  color: string;

  @ManyToOne(() => Project, (p) => p.labels, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ManyToMany(() => Task, (t) => t.labels)
  tasks: Task[];
}
