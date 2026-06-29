import { Entity, Column, ManyToOne, OneToMany, JoinColumn, Index } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Workspace } from './workspace.entity';
import { User } from './user.entity';
import { Task } from './task.entity';
import { Label } from './label.entity';

export enum ProjectStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
}

@Entity('projects')
@Index(['workspaceId', 'key'], { unique: true })
export class Project extends BaseEntity {
  @Column({ name: 'workspace_id' })
  workspaceId: string;

  @Column({ name: 'created_by_id' })
  createdById: string;

  @Column({ length: 120 })
  name: string;

  @Column({ length: 10 })
  key: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: ProjectStatus,
    default: ProjectStatus.ACTIVE,
  })
  status: ProjectStatus;

  @Column({ name: 'icon_url', nullable: true })
  iconUrl: string;

  @ManyToOne(() => Workspace, (w) => w.projects, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace: Workspace;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;

  @OneToMany(() => Task, (t) => t.project)
  tasks: Task[];

  @OneToMany(() => Label, (l) => l.project)
  labels: Label[];
}
