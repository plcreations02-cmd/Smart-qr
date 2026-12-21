import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  AdminSalesLeadQueryDto,
  AdminUpdateSalesLeadDto,
  ConvertSalesLeadDto,
} from './dto/sales-lead.dto';
import { SalesLeadsService } from './sales-leads.service';

@Controller('admin/sales-leads')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class AdminSalesLeadsController {
  constructor(private readonly salesLeadsService: SalesLeadsService) {}

  @Get()
  listLeads(@Query() query: AdminSalesLeadQueryDto) {
    return this.salesLeadsService.listAdminLeads(query);
  }

  @Get(':id')
  getLead(@Param('id') id: string) {
    return this.salesLeadsService.getAdminLead(id);
  }

  @Patch(':id')
  updateLead(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: AdminUpdateSalesLeadDto,
  ) {
    return this.salesLeadsService.updateAdminLead(req.user.id, id, dto);
  }

  @Post(':id/convert')
  convertLead(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ConvertSalesLeadDto,
  ) {
    return this.salesLeadsService.convertLead(req.user.id, req.user.role, id, dto);
  }
}
