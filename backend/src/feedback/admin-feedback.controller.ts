import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AdminFeedbackQueryDto } from './dto/feedback-query.dto';
import {
  AdminFeedbackDetail,
  AdminFeedbackResponse,
  FeedbackService,
} from './feedback.service';

@Controller('admin/feedback')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class AdminFeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Get()
  getAdminFeedback(@Query() query: AdminFeedbackQueryDto): Promise<AdminFeedbackResponse> {
    return this.feedbackService.getAdminFeedback(query);
  }

  @Get(':id')
  getAdminFeedbackById(@Param('id') id: string): Promise<AdminFeedbackDetail> {
    return this.feedbackService.getAdminFeedbackById(id);
  }
}
