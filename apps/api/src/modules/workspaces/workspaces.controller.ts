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
import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { User } from '../../database/entities/user.entity';

@ApiTags('Workspaces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('organizations/:orgId/workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a workspace inside an organization' })
  create(
    @Param('orgId', ParseUuidPipe) orgId: string,
    @Body() dto: CreateWorkspaceDto,
    @CurrentUser() user: User,
  ) {
    return this.workspacesService.create(orgId, user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all workspaces in an organization' })
  findAll(@Param('orgId', ParseUuidPipe) orgId: string, @CurrentUser() user: User) {
    return this.workspacesService.findAll(orgId, user.id);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get a workspace by slug' })
  findOne(
    @Param('orgId', ParseUuidPipe) orgId: string,
    @Param('slug') slug: string,
    @CurrentUser() user: User,
  ) {
    return this.workspacesService.findOne(orgId, slug, user.id);
  }

  @Patch(':id')
  update(
    @Param('orgId', ParseUuidPipe) orgId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateWorkspaceDto,
    @CurrentUser() user: User,
  ) {
    return this.workspacesService.update(id, user.id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete (deactivate) a workspace' })
  remove(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.workspacesService.remove(id, user.id);
  }
}
