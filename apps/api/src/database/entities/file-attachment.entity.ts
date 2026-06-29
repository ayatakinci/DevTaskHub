import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Task } from './task.entity';
import { User } from './user.entity';
import { Comment } from './comment.entity';

@Entity('file_attachments')
export class FileAttachment extends BaseEntity {
  @Column({ name: 'task_id', nullable: true })
  taskId: string;

  @Column({ name: 'comment_id', nullable: true })
  commentId: string;

  @Column({ name: 'uploader_id' })
  uploaderId: string;

  @Column({ name: 'original_name', length: 255 })
  originalName: string;

  @Column({ name: 's3_key' })
  s3Key: string;

  @Column({ name: 'size_bytes', type: 'bigint' })
  sizeBytes: number;

  @Column({ name: 'mime_type', length: 100 })
  mimeType: string;

  @ManyToOne(() => Task, (t) => t.attachments, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task: Task;

  @ManyToOne(() => Comment, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'comment_id' })
  comment: Comment;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'uploader_id' })
  uploader: User;
}
