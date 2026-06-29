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
import { IsEmail, IsString, IsUUID, MinLength } from 'class-validator';
import { PartnerInvitesService } from './partner-invites.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { User } from '../../database/entities/user.entity';

class CreateInviteDto {
  @IsEmail() email: string;
  @IsUUID() projectId: string;
}

class AcceptInviteDto {
  @IsString() @MinLength(8) password: string;
  @IsString() firstName: string;
  @IsString() lastName: string;
}

@ApiTags('Partner Invites')
@Controller('organizations/:orgId/partner-invites')
export class PartnerInvitesController {
  constructor(private readonly service: PartnerInvitesService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Send a scoped partner invite (admin/owner only)' })
  create(
    @Param('orgId', ParseUuidPipe) orgId: string,
    @Body() dto: CreateInviteDto,
    @CurrentUser() user: User,
  ) {
    return this.service.createInvite(orgId, dto.projectId, dto.email, user.id);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List all partner invites for an organization' })
  listAll(@Param('orgId', ParseUuidPipe) orgId: string, @CurrentUser() user: User) {
    return this.service.listForOrg(orgId, user.id);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a partner invite' })
  revoke(@Param('id', ParseUuidPipe) id: string, @CurrentUser() user: User) {
    return this.service.revokeInvite(id, user.id);
  }

  // Public — called by the partner portal (no JWT required)
  @Post('accept/:token')
  @ApiOperation({ summary: 'Accept a partner invite and create/login account' })
  accept(@Param('token') token: string, @Body() dto: AcceptInviteDto) {
    return this.service.acceptInvite(token, dto.password, dto.firstName, dto.lastName);
  }
}
