import { Module } from '@nestjs/common';
import { AdminAuditService } from './admin-audit.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  controllers: [AdminController],
  providers: [AdminService, AdminAuditService],
  exports: [AdminAuditService],
})
export class AdminModule {}
