import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { validateEnv } from './config/env.config';
import { FeedbackModule } from './feedback/feedback.module';
import { HealthModule } from './health/health.module';
import { MembersModule } from './members/members.module';
import { PrismaModule } from './prisma/prisma.module';
import { QrModule } from './qr/qr.module';
import { RegistrationsModule } from './registrations/registrations.module';
import { RewardsModule } from './rewards/rewards.module';
import { SalesLeadsModule } from './sales-leads/sales-leads.module';
import { SalesModule } from './sales/sales.module';
import { UploadsModule } from './uploads/uploads.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    RegistrationsModule,
    AdminModule,
    MembersModule,
    QrModule,
    FeedbackModule,
    UploadsModule,
    SalesModule,
    SalesLeadsModule,
    RewardsModule,
  ],
})
export class AppModule {}
