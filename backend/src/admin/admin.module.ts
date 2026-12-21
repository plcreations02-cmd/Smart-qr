import { Module } from '@nestjs/common';
import { AdminAuditService } from './admin-audit.service';
import { AdminSalesService } from './admin-sales.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  controllers: [AdminController],
  providers: [AdminService, AdminSalesService, AdminAuditService],
  exports: [AdminAuditService],
})
export class AdminModule {}
