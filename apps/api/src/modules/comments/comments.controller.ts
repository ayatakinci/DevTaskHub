import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { User } from '../../database/entities/user.entity';

@ApiTags('Comments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tasks/:taskId/comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  @ApiOperation({ summary: 'Add a comment (or reply) to a task' })
  create(
    @Param('taskId', ParseUuidPipe) taskId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: User,
  ) {
    return this.commentsService.create(taskId, user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all top-level comments with nested replies' })
  findAll(@Param('taskId', ParseUuidPipe) taskId: string) {
    return this.commentsService.findAllForTask(taskId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a comment (author only)' })
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateCommentDto,
    @CurrentUser() user: User,
  ) {
    return this.commentsService.update(id, user.id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a comment (author only)' })
  remove(@Param('id', ParseUuidPipe) id: string, @CurrentUser() user: User) {
    return this.commentsService.remove(id, user.id);
  }
}
