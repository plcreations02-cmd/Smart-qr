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
  AdminAdjustWalletDto,
  AdminCommissionsQueryDto,
  AdminMilestonesQueryDto,
  AdminReferralsQueryDto,
  UpdateMilestoneStatusDto,
} from './dto/rewards.dto';
import { RewardsService } from './rewards.service';

@Controller('rewards')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RewardsController {
  constructor(private readonly rewardsService: RewardsService) {}

  @Get('member/wallet')
  @Roles(UserRole.MEMBER)
  getMemberWallet(@Req() req: AuthenticatedRequest) {
    return this.rewardsService.getMemberWallet(req.user.id);
  }

  @Get('member/referrals')
  @Roles(UserRole.MEMBER)
  getMemberReferrals(@Req() req: AuthenticatedRequest) {
    return this.rewardsService.getMemberReferrals(req.user.id);
  }

  @Get('sales/wallet')
  @Roles(UserRole.SALES_EXECUTIVE)
  getSalesWallet(@Req() req: AuthenticatedRequest) {
    return this.rewardsService.getSalesWallet(req.user.id);
  }

  @Get('admin/summary')
  @Roles(UserRole.SUPER_ADMIN)
  getAdminSummary() {
    return this.rewardsService.getAdminSummary();
  }

  @Get('admin/referrals')
  @Roles(UserRole.SUPER_ADMIN)
  listAdminReferrals(@Query() query: AdminReferralsQueryDto) {
    return this.rewardsService.listAdminReferrals(query);
  }

  @Get('admin/commissions')
  @Roles(UserRole.SUPER_ADMIN)
  listAdminCommissions(@Query() query: AdminCommissionsQueryDto) {
    return this.rewardsService.listAdminCommissions(query);
  }

  @Get('admin/milestones')
  @Roles(UserRole.SUPER_ADMIN)
  listAdminMilestones(@Query() query: AdminMilestonesQueryDto) {
    return this.rewardsService.listAdminMilestones(query);
  }

  @Patch('admin/milestones/:memberProfileId')
  @Roles(UserRole.SUPER_ADMIN)
  updateMilestoneStatus(
    @Param('memberProfileId') memberProfileId: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateMilestoneStatusDto,
  ) {
    return this.rewardsService.updateMilestoneStatus(req.user.id, memberProfileId, dto);
  }

  @Post('admin/wallets/:userId/adjust')
  @Roles(UserRole.SUPER_ADMIN)
  adjustWallet(
    @Param('userId') userId: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: AdminAdjustWalletDto,
  ) {
    return this.rewardsService.adjustWallet(req.user.id, userId, dto);
  }

  @Get('admin/export/:kind')
  @Roles(UserRole.SUPER_ADMIN)
  async exportAdminCsv(@Param('kind') kind: string, @Res() res: Response): Promise<void> {
    const { csv, filename } = await this.rewardsService.exportAdminCsv(kind);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
}
