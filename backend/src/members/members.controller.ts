import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SafeMemberProfile } from '../common/serializers/safe-serializers';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { MembersService } from './members.service';

@Controller('members')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.MEMBER)
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get('me/profile')
  getMyProfile(@Req() req: AuthenticatedRequest): Promise<SafeMemberProfile> {
    return this.membersService.getMyProfile(req.user.id);
  }

  @Patch('me/profile')
  updateMyProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ): Promise<SafeMemberProfile> {
    return this.membersService.updateMyProfile(req.user.id, dto);
  }
}
