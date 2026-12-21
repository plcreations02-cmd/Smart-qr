import { Module } from '@nestjs/common';
import { RewardsModule } from '../rewards/rewards.module';
import { RegistrationRateLimiter } from './registration-rate-limiter';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

@Module({
  imports: [RewardsModule],
  controllers: [RegistrationsController],
  providers: [RegistrationsService, RegistrationRateLimiter],
})
export class RegistrationsModule {}
