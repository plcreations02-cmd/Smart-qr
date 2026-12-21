import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { RewardsModule } from '../rewards/rewards.module';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

@Module({
  imports: [AdminModule, RewardsModule],
  controllers: [SalesController],
  providers: [SalesService],
})
export class SalesModule {}
