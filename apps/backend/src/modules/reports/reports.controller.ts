import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateReportDto } from './dto/create-report.dto';
import { ReportActionDto } from './dto/report-action.dto';
import { ReportsService } from './reports.service';

@Controller('reports')
@SkipClubGuard()
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post('user')
  @UseGuards(JwtAuthGuard)
  async createReport(@Body() dto: CreateReportDto, @Request() req: any) {
    return this.reportsService.createReport(dto, req.user);
  }

  @Get('user')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async findAllReports(@Query('status') status?: string) {
    return this.reportsService.findAllReports(status);
  }

  @Patch('user/:id/action')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async executeAction(
    @Param('id') id: string,
    @Body() dto: ReportActionDto,
    @Request() req: any,
  ) {
    return this.reportsService.executeAction(id, dto, req.user);
  }

  @Delete('user/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async deleteReport(@Param('id') id: string, @Request() req: any) {
    return this.reportsService.deleteReport(id, req.user);
  }
}

