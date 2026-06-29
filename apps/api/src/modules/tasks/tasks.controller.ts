import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { User } from '../../database/entities/user.entity';

@ApiTags('Tasks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @ApiOperation({ summary: 'Create a task in a project' })
  create(
    @Param('projectId', ParseUuidPipe) projectId: string,
    @Body() dto: CreateTaskDto,
    @CurrentUser() user: User,
  ) {
    return this.tasksService.create(projectId, user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List tasks with filtering and pagination' })
  findAll(
    @Param('projectId', ParseUuidPipe) projectId: string,
    @Query() query: QueryTasksDto,
  ) {
    return this.tasksService.findAll(projectId, query);
  }

  @Get('execution-order')
  @ApiOperation({ summary: 'Return topologically sorted task IDs (dependency order)' })
  executionOrder(@Param('projectId', ParseUuidPipe) projectId: string) {
    return this.tasksService.getExecutionOrder(projectId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single task by ID' })
  findOne(@Param('id', ParseUuidPipe) id: string) {
    return this.tasksService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update task fields (validates dependencies before marking done)' })
  update(@Param('id', ParseUuidPipe) id: string, @Body() dto: UpdateTaskDto) {
    return this.tasksService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a task' })
  remove(@Param('id', ParseUuidPipe) id: string) {
    return this.tasksService.remove(id);
  }
}
