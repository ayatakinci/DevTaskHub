import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Notification,
  NotificationType,
} from '../../database/entities/notification.entity';
import { MinHeap } from '../../shared/dsa/min-heap';

interface NotificationPayload {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, any>;
  priority?: number;
}

@Injectable()
export class NotificationsService {
  // In-memory priority queue — in prod this would be a Redis-backed queue
  private queue = new MinHeap<Notification>(
    (a, b) => a.priority - b.priority,
  );

  constructor(
    @InjectRepository(Notification)
    private notifRepo: Repository<Notification>,
  ) {}

  async enqueue(payload: NotificationPayload): Promise<Notification> {
    const notif = await this.notifRepo.save(
      this.notifRepo.create({
        recipientId: payload.recipientId,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        metadata: payload.metadata ?? {},
        priority: payload.priority ?? 5,
      }),
    );
    this.queue.push(notif);
    return notif;
  }

  async getForUser(userId: string, unreadOnly = false) {
    const qb = this.notifRepo
      .createQueryBuilder('n')
      .where('n.recipient_id = :userId', { userId })
      .orderBy('n.priority', 'ASC')
      .addOrderBy('n.created_at', 'DESC')
      .take(50);

    if (unreadOnly) qb.andWhere('n.is_read = false');
    return qb.getMany();
  }

  async markRead(id: string, userId: string): Promise<void> {
    await this.notifRepo.update({ id, recipientId: userId }, { isRead: true });
  }

  async markAllRead(userId: string): Promise<void> {
    await this.notifRepo.update({ recipientId: userId, isRead: false }, { isRead: true });
  }

  /** Drain up to N notifications from the priority queue (for batch delivery) */
  drainQueue(n = 10): Notification[] {
    const batch: Notification[] = [];
    while (!this.queue.isEmpty() && batch.length < n) {
      batch.push(this.queue.pop());
    }
    return batch;
  }
}
