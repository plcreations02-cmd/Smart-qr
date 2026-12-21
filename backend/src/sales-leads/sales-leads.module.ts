import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { RewardsModule } from '../rewards/rewards.module';
import { AdminSalesLeadsController } from './admin-sales-leads.controller';
import { SalesLeadsController } from './sales-leads.controller';
import { SalesLeadsService } from './sales-leads.service';

@Module({
  imports: [AdminModule, AuthModule, RewardsModule],
  controllers: [SalesLeadsController, AdminSalesLeadsController],
  providers: [SalesLeadsService],
  exports: [SalesLeadsService],
})
export class SalesLeadsModule {}
