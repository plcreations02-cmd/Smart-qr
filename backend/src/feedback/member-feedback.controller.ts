import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { FeedbackQueryDto } from './dto/feedback-query.dto';
import { FeedbackService, MemberFeedbackResponse } from './feedback.service';

@Controller('members/me/feedback')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.MEMBER)
export class MemberFeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Get()
  getMemberFeedback(
    @Req() req: AuthenticatedRequest,
    @Query() query: FeedbackQueryDto,
  ): Promise<MemberFeedbackResponse> {
    return this.feedbackService.getMemberFeedback(req.user.id, query);
  }
}
