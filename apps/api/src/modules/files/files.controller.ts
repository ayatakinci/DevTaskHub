import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsUUID, IsIn, Min, Max } from 'class-validator';
import { FilesService } from './files.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { User } from '../../database/entities/user.entity';

class PresignDto {
  @IsString() originalName: string;
  @IsString() mimeType: string;
  @IsNumber() @Min(1) @Max(50 * 1024 * 1024) sizeBytes: number;
}

class ConfirmUploadDto {
  @IsString() s3Key: string;
  @IsString() originalName: string;
  @IsString() mimeType: string;
  @IsNumber() sizeBytes: number;
  @IsOptional() @IsUUID() taskId?: string;
  @IsOptional() @IsUUID() commentId?: string;
}

@ApiTags('Files')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('presign')
  @ApiOperation({ summary: 'Get a presigned S3 PUT URL for direct browser upload' })
  presign(@Body() dto: PresignDto, @CurrentUser() user: User) {
    return this.filesService.createPresignedUploadUrl(
      user.id,
      dto.originalName,
      dto.mimeType,
      dto.sizeBytes,
    );
  }

  @Post('confirm')
  @ApiOperation({ summary: 'Register a completed S3 upload as a FileAttachment record' })
  confirm(@Body() dto: ConfirmUploadDto, @CurrentUser() user: User) {
    return this.filesService.confirmUpload(
      user.id,
      dto.s3Key,
      dto.originalName,
      dto.mimeType,
      dto.sizeBytes,
      dto.taskId,
      dto.commentId,
    );
  }

  @Get(':id/download-url')
  @ApiOperation({ summary: 'Get a 15-minute presigned download URL' })
  downloadUrl(@Param('id', ParseUuidPipe) id: string) {
    return this.filesService.getDownloadUrl(id);
  }

  @Get('task/:taskId')
  @ApiOperation({ summary: 'List all file attachments for a task' })
  forTask(@Param('taskId', ParseUuidPipe) taskId: string) {
    return this.filesService.findForTask(taskId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a file from S3 and the database' })
  remove(@Param('id', ParseUuidPipe) id: string, @CurrentUser() user: User) {
    return this.filesService.remove(id, user.id);
  }
}
