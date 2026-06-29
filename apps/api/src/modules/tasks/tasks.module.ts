import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TaskDependencyService } from './task-dependency.service';
import { Task } from '../../database/entities/task.entity';
import { TaskDependency } from '../../database/entities/task-dependency.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Task, TaskDependency])],
  controllers: [TasksController],
  providers: [TasksService, TaskDependencyService],
  exports: [TasksService],
})
export class TasksModule {}
