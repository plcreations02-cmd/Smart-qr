import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  ConvertSalesLeadDto,
  CreateSalesLeadDto,
  SalesLeadQueryDto,
  UpdateSalesLeadDto,
} from './dto/sales-lead.dto';
import { SalesLeadsService } from './sales-leads.service';

@Controller('sales/leads')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SALES_EXECUTIVE)
export class SalesLeadsController {
  constructor(private readonly salesLeadsService: SalesLeadsService) {}

  @Get()
  listLeads(@Req() req: AuthenticatedRequest, @Query() query: SalesLeadQueryDto) {
    return this.salesLeadsService.listSalesLeads(req.user.id, query);
  }

  @Post()
  createDraft(@Req() req: AuthenticatedRequest, @Body() dto: CreateSalesLeadDto) {
    return this.salesLeadsService.createDraft(req.user.id, dto);
  }

  @Get(':id')
  getLead(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.salesLeadsService.getSalesLead(req.user.id, id);
  }

  @Patch(':id')
  updateLead(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateSalesLeadDto,
  ) {
    return this.salesLeadsService.updateSalesLead(req.user.id, id, dto);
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
