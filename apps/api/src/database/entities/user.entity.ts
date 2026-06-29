import { Entity, Column, OneToMany, Index } from 'typeorm';
import { Exclude } from 'class-transformer';
import { BaseEntity } from './base.entity';
import { OrganizationMember } from './organization-member.entity';
import { Task } from './task.entity';
import { Comment } from './comment.entity';
import { RefreshToken } from './refresh-token.entity';
import { Notification } from './notification.entity';

@Entity('users')
export class User extends BaseEntity {
  @Index({ unique: true })
  @Column({ length: 254 })
  email: string;

  @Exclude()
  @Column({ name: 'password_hash' })
  passwordHash: string;

  @Column({ name: 'first_name', length: 60 })
  firstName: string;

  @Column({ name: 'last_name', length: 60 })
  lastName: string;

  @Column({ name: 'avatar_url', nullable: true })
  avatarUrl: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'is_email_verified', default: false })
  isEmailVerified: boolean;

  @OneToMany(() => OrganizationMember, (m) => m.user)
  memberships: OrganizationMember[];

  @OneToMany(() => Task, (t) => t.assignee)
  assignedTasks: Task[];

  @OneToMany(() => Task, (t) => t.reporter)
  reportedTasks: Task[];

  @OneToMany(() => Comment, (c) => c.author)
  comments: Comment[];

  @OneToMany(() => RefreshToken, (rt) => rt.user)
  refreshTokens: RefreshToken[];

  @OneToMany(() => Notification, (n) => n.recipient)
  notifications: Notification[];

  get fullName(): string {
    return `${this.firstName} ${this.lastName}`;
  }
}
