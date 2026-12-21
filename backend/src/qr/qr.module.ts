import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RewardsModule } from '../rewards/rewards.module';
import { PublicQrController } from './public-qr.controller';
import { QrController } from './qr.controller';
import { QrService } from './qr.service';

@Module({
  imports: [AuthModule, RewardsModule],
  controllers: [QrController, PublicQrController],
  providers: [QrService],
  exports: [QrService],
})
export class QrModule {}
