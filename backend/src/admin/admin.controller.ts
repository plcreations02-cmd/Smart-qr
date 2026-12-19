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

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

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
}
