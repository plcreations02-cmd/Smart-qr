import { Module } from '@nestjs/common';
import { RegistrationRateLimiter } from './registration-rate-limiter';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

@Module({
  controllers: [RegistrationsController],
  providers: [RegistrationsService, RegistrationRateLimiter],
})
export class RegistrationsModule {}
