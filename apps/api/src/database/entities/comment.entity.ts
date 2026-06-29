import { Entity, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Task } from './task.entity';
import { User } from './user.entity';

@Entity('comments')
export class Comment extends BaseEntity {
  @Column({ name: 'task_id' })
  taskId: string;

  @Column({ name: 'author_id' })
  authorId: string;

  @Column({ name: 'parent_id', nullable: true })
  parentId: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ name: 'is_edited', default: false })
  isEdited: boolean;

  @ManyToOne(() => Task, (t) => t.comments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task: Task;

  @ManyToOne(() => User, (u) => u.comments, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'author_id' })
  author: User;

  @ManyToOne(() => Comment, (c) => c.replies, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parent_id' })
  parent: Comment;

  @OneToMany(() => Comment, (c) => c.parent)
  replies: Comment[];
}
