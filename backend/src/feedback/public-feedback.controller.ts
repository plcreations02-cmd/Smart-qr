import { Body, Controller, Param, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { FeedbackService, PublicFeedbackResponse } from './feedback.service';
import { FeedbackRateLimiter } from './rate-limiter';

@Controller('public/q')
export class PublicFeedbackController {
  constructor(
    private readonly feedbackService: FeedbackService,
    private readonly rateLimiter: FeedbackRateLimiter,
  ) {}

  @Post(':uniqueCode/feedback')
  submitPublicFeedback(
    @Param('uniqueCode') uniqueCode: string,
    @Body() dto: SubmitFeedbackDto,
    @Req() req: Request,
  ): Promise<PublicFeedbackResponse> {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    this.rateLimiter.check(`${clientIp}:${uniqueCode}`);
    return this.feedbackService.submitPublicFeedback(uniqueCode, dto);
  }
}
