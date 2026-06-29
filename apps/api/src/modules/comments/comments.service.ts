import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Comment } from '../../database/entities/comment.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../../database/entities/notification.entity';
import { Task } from '../../database/entities/task.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment) private commentRepo: Repository<Comment>,
    @InjectRepository(Task) private taskRepo: Repository<Task>,
    private notificationsService: NotificationsService,
  ) {}

  async create(taskId: string, authorId: string, dto: CreateCommentDto): Promise<Comment> {
    const task = await this.taskRepo.findOne({ where: { id: taskId } });
    if (!task) throw new NotFoundException(`Task ${taskId} not found`);

    const comment = await this.commentRepo.save(
      this.commentRepo.create({
        taskId,
        authorId,
        content: dto.content,
        parentId: dto.parentId ?? null,
      }),
    );

    // Notify task assignee if different from commenter
    if (task.assigneeId && task.assigneeId !== authorId) {
      await this.notificationsService.enqueue({
        recipientId: task.assigneeId,
        type: NotificationType.TASK_COMMENTED,
        title: 'New comment on your task',
        message: `Someone commented on "${task.title}"`,
        metadata: { taskId, commentId: comment.id },
        priority: 3,
      });
    }

    return this.findOne(comment.id);
  }

  async findAllForTask(taskId: string): Promise<Comment[]> {
    // Return top-level comments with nested replies
    return this.commentRepo.find({
      where: { taskId, parentId: IsNull() },
      relations: ['author', 'replies', 'replies.author'],
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Comment> {
    const comment = await this.commentRepo.findOne({
      where: { id },
      relations: ['author', 'replies', 'replies.author'],
    });
    if (!comment) throw new NotFoundException(`Comment ${id} not found`);
    return comment;
  }

  async update(id: string, userId: string, dto: UpdateCommentDto): Promise<Comment> {
    const comment = await this.findOne(id);
    if (comment.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own comments');
    }
    comment.content = dto.content;
    comment.isEdited = true;
    await this.commentRepo.save(comment);
    return this.findOne(id);
  }

  async remove(id: string, userId: string): Promise<void> {
    const comment = await this.findOne(id);
    if (comment.authorId !== userId) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await this.commentRepo.remove(comment);
  }
}
