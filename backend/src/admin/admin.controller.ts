import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AdminSalesService } from './admin-sales.service';
import {
  AdminMemberDetail,
  AdminMemberListItem,
  AdminPaymentsResponse,
  AdminQrCodeListItem,
  AdminRegistrationDetail,
  AdminRegistrationListItem,
  AdminReportResponse,
  AdminService,
  AdminStatsResponse,
  AuditLogListItem,
  PaginatedResponse,
  PlatformSettingsResponse,
  serializeRowsToCsv,
} from './admin.service';
import { DecisionDto } from './dto/decision.dto';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import { ListMembersQueryDto } from './dto/list-members-query.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';
import { ListQrCodesQueryDto } from './dto/list-qr-codes-query.dto';
import { ListRegistrationsQueryDto } from './dto/list-registrations-query.dto';
import { ReportQueryDto } from './dto/report-query.dto';
import { UpdateMemberStatusDto } from './dto/update-member-status.dto';
import { UpdateQrStatusDto } from './dto/update-qr-status.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import {
  CreateSalesExecutiveDto,
  RegistrationApprovalDecisionDto,
  ResetSalesPasswordDto,
  SalesReportQueryDto,
  UpdateSalesExecutiveDto,
  UpdateSalesExecutiveStatusDto,
} from './dto/sales-admin.dto';
import { ResolveChangeRequestDto } from '../sales/dto/resolve-change-request.dto';
import { UpdateFullBusinessProfileDto } from '../sales/dto/update-sales-member.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminSalesService: AdminSalesService,
  ) {}

  @Get('stats')
  getStats(): Promise<AdminStatsResponse> {
    return this.adminService.getStats();
  }

  @Get('registrations')
  listRegistrations(
    @Query() query: ListRegistrationsQueryDto,
  ): Promise<AdminRegistrationListItem[]> {
    return this.adminService.listRegistrations(query);
  }

  @Get('registrations/:id')
  getRegistrationById(@Param('id') id: string): Promise<AdminRegistrationDetail> {
    return this.adminService.getRegistrationById(id);
  }

  @Post('registrations/:id/decision')
  decideRegistration(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: DecisionDto,
  ): Promise<AdminRegistrationDetail> {
    return this.adminService.decideRegistration(id, req.user.id, dto);
  }

  @Get('payments')
  listPayments(@Query() query: ListPaymentsQueryDto): Promise<AdminPaymentsResponse> {
    return this.adminService.listPayments(query);
  }

  @Get('members')
  listMembers(
    @Query() query: ListMembersQueryDto,
  ): Promise<PaginatedResponse<AdminMemberListItem>> {
    return this.adminService.listMembers(query);
  }

  @Get('members/:id')
  getMemberById(@Param('id') id: string): Promise<AdminMemberDetail> {
    return this.adminService.getMemberById(id);
  }

  @Patch('members/:id/status')
  updateMemberStatus(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateMemberStatusDto,
  ): Promise<AdminMemberDetail> {
    return this.adminService.updateMemberStatus(id, req.user.id, dto);
  }

  @Get('qr-codes')
  listQrCodes(
    @Query() query: ListQrCodesQueryDto,
  ): Promise<PaginatedResponse<AdminQrCodeListItem>> {
    return this.adminService.listQrCodes(query);
  }

  @Patch('qr-codes/:id/status')
  updateQrStatus(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateQrStatusDto,
  ): Promise<AdminQrCodeListItem> {
    return this.adminService.updateQrStatus(id, req.user.id, dto);
  }

  @Get('reports/:type')
  async getReport(
    @Param('type') type: string,
    @Query() query: ReportQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminReportResponse | string> {
    const report = await this.adminService.getReport(type, query);
    if (query.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="smartqr-${report.type}-report.csv"`,
      );
      return serializeRowsToCsv(report.rows);
    }
    return report;
  }

  @Get('settings')
  getSettings(): Promise<PlatformSettingsResponse> {
    return this.adminService.getSettings();
  }

  @Patch('settings')
  updateSettings(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateSettingsDto,
  ): Promise<PlatformSettingsResponse> {
    return this.adminService.updateSettings(req.user.id, dto);
  }

  @Get('audit-logs')
  listAuditLogs(
    @Query() query: ListAuditLogsQueryDto,
  ): Promise<PaginatedResponse<AuditLogListItem>> {
    return this.adminService.listAuditLogs(query);
  }

  @Get('sales-executives')
  listSalesExecutives() {
    return this.adminSalesService.listSalesExecutives();
  }

  @Post('sales-executives')
  createSalesExecutive(@Req() req: AuthenticatedRequest, @Body() dto: CreateSalesExecutiveDto) {
    return this.adminSalesService.createSalesExecutive(req.user.id, dto);
  }

  @Patch('sales-executives/:id')
  updateSalesExecutive(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateSalesExecutiveDto,
  ) {
    return this.adminSalesService.updateSalesExecutive(req.user.id, id, dto);
  }

  @Patch('sales-executives/:id/status')
  updateSalesExecutiveStatus(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateSalesExecutiveStatusDto,
  ) {
    return this.adminSalesService.updateSalesExecutiveStatus(req.user.id, id, dto);
  }

  @Post('sales-executives/:id/reset-password')
  resetSalesExecutivePassword(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: ResetSalesPasswordDto,
  ) {
    return this.adminSalesService.resetSalesExecutivePassword(req.user.id, id, dto);
  }

  @Get('sales-reports')
  getSalesReports(@Query() query: SalesReportQueryDto) {
    return this.adminSalesService.getSalesReports(query);
  }

  @Post('registrations/:id/registration-decision')
  decideRegistrationApprovalOnly(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: RegistrationApprovalDecisionDto,
  ) {
    return this.adminSalesService.decideRegistrationApprovalOnly(id, req.user.id, dto);
  }

  @Patch('members/:id/profile')
  updateMemberProfile(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateFullBusinessProfileDto,
  ) {
    return this.adminSalesService.updateMemberProfileByAdmin(id, req.user.id, dto);
  }

  @Get('change-requests')
  listChangeRequests() {
    return this.adminSalesService.listAllChangeRequests();
  }

  @Post('change-requests/:id/resolve')
  resolveChangeRequest(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: ResolveChangeRequestDto,
  ) {
    return this.adminSalesService.resolveChangeRequestByAdmin(id, req.user.id, dto);
  }
}
