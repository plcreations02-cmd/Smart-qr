import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminFeedbackController } from './admin-feedback.controller';
import { FeedbackService } from './feedback.service';
import { MemberFeedbackController } from './member-feedback.controller';
import { PublicFeedbackController } from './public-feedback.controller';
import { FeedbackRateLimiter } from './rate-limiter';

@Module({
  imports: [AuthModule],
  controllers: [
    PublicFeedbackController,
    MemberFeedbackController,
    AdminFeedbackController,
  ],
  providers: [FeedbackService, FeedbackRateLimiter],
  exports: [FeedbackService],
})
export class FeedbackModule {}
