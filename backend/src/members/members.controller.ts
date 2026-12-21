import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SafeMemberProfile } from '../common/serializers/safe-serializers';
import { CreateChangeRequestDto } from './dto/create-change-request.dto';
import { SubmitMemberPaymentDto } from './dto/submit-member-payment.dto';
import {
  MemberPaymentsResponse,
  MembersService,
  SubmitMemberPaymentResponse,
} from './members.service';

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
    @Body() rawBody: Record<string, unknown>,
  ): Promise<SafeMemberProfile> {
    return this.membersService.updateMyProfile(req.user.id, rawBody);
  }

  @Get('me/change-requests')
  getMyChangeRequests(@Req() req: AuthenticatedRequest) {
    return this.membersService.getMyChangeRequests(req.user.id);
  }

  @Post('me/change-requests')
  createChangeRequest(@Req() req: AuthenticatedRequest, @Body() dto: CreateChangeRequestDto) {
    return this.membersService.createChangeRequest(req.user.id, dto);
  }

  @Get('me/business-sites')
  getMyBusinessSites(@Req() req: AuthenticatedRequest) {
    return this.membersService.getMyBusinessSites(req.user.id);
  }

  @Get('me/payments')
  getMyPayments(@Req() req: AuthenticatedRequest): Promise<MemberPaymentsResponse> {
    return this.membersService.getMyPayments(req.user.id);
  }

  @Post('me/payments')
  submitMyPayment(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SubmitMemberPaymentDto,
  ): Promise<SubmitMemberPaymentResponse> {
    return this.membersService.submitMyPayment(req.user.id, dto);
  }
}
