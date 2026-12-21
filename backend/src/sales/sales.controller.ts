import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateBusinessSiteDto, UpdateBusinessSiteDto } from './dto/business-site.dto';
import { CreateSalesMemberDto } from './dto/create-sales-member.dto';
import { ResolveChangeRequestDto } from './dto/resolve-change-request.dto';
import { UpdateFullBusinessProfileDto } from './dto/update-sales-member.dto';
import { SalesService } from './sales.service';

@Controller('sales')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SALES_EXECUTIVE)
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Get('dashboard')
  getDashboard(@Req() req: AuthenticatedRequest) {
    return this.salesService.getDashboard(req.user.id);
  }

  @Get('members')
  listMembers(@Req() req: AuthenticatedRequest) {
    return this.salesService.listMembers(req.user.id);
  }

  @Post('members')
  createMember(@Req() req: AuthenticatedRequest, @Body() dto: CreateSalesMemberDto) {
    return this.salesService.createMember(req.user.id, dto);
  }

  @Get('members/:id')
  getMemberById(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.salesService.getMemberById(req.user.id, id);
  }

  @Patch('members/:id')
  updateMember(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateFullBusinessProfileDto,
  ) {
    return this.salesService.updateMember(req.user.id, id, dto);
  }

  @Post('members/:id/business-sites')
  createBusinessSite(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: CreateBusinessSiteDto,
  ) {
    return this.salesService.createBusinessSite(req.user.id, id, dto);
  }

  @Patch('business-sites/:siteId')
  updateBusinessSite(
    @Req() req: AuthenticatedRequest,
    @Param('siteId') siteId: string,
    @Body() dto: UpdateBusinessSiteDto,
  ) {
    return this.salesService.updateBusinessSite(req.user.id, siteId, dto);
  }

  @Get('change-requests')
  listChangeRequests(@Req() req: AuthenticatedRequest) {
    return this.salesService.listChangeRequests(req.user.id);
  }

  @Post('change-requests/:id/resolve')
  resolveChangeRequest(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ResolveChangeRequestDto,
  ) {
    return this.salesService.resolveChangeRequest(req.user.id, id, dto);
  }
}
