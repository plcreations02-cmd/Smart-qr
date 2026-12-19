import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PublicQrController } from './public-qr.controller';
import { QrController } from './qr.controller';
import { QrService } from './qr.service';

@Module({
  imports: [AuthModule],
  controllers: [QrController, PublicQrController],
  providers: [QrService],
  exports: [QrService],
})
export class QrModule {}
