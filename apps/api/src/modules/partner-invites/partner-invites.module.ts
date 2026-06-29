import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PartnerInvitesController } from './partner-invites.controller';
import { PartnerInvitesService } from './partner-invites.service';
import { PartnerInvite } from '../../database/entities/partner-invite.entity';
import { User } from '../../database/entities/user.entity';
import { OrganizationMember } from '../../database/entities/organization-member.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([PartnerInvite, User, OrganizationMember]),
    AuthModule,
  ],
  controllers: [PartnerInvitesController],
  providers: [PartnerInvitesService],
})
export class PartnerInvitesModule {}
