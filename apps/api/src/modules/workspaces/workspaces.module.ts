import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WorkspacesController } from './workspaces.controller';
import { WorkspacesService } from './workspaces.service';
import { Workspace } from '../../database/entities/workspace.entity';
import { OrganizationMember } from '../../database/entities/organization-member.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Workspace, OrganizationMember])],
  controllers: [WorkspacesController],
  providers: [WorkspacesService],
  exports: [WorkspacesService],
})
export class WorkspacesModule {}
