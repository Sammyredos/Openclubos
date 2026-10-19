import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { ReportStatus, MemberStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { CreateReportDto } from './dto/create-report.dto';
import { ReportActionDto } from './dto/report-action.dto';

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates an infraction report filed against a golfer.
   * If the golfer or reporter is not an active registered account, the report is saved
   * with null foreign keys and preserved metadata—NEVER auto-creating dummy user accounts.
   */
  async createReport(dto: CreateReportDto, reqUser?: any, xUserId?: string) {
    this.logger.log(
      `Ingesting report: reason="${dto.reason}", reportedId="${dto.reportedId}", reporter="${dto.reporterName || dto.reporterId}"`,
    );

    // 1. Resolve Reporter User (Optional)
    let reporter: any = null;
    const candidateReporterId = reqUser?.id || xUserId || dto.reporterId;

    if (
      candidateReporterId &&
      candidateReporterId !== 'anonymous' &&
      candidateReporterId !== 'guest'
    ) {
      reporter = await this.prisma.user
        .findUnique({
          where: { id: candidateReporterId },
        })
        .catch(() => null);

      if (!reporter && candidateReporterId.includes('@')) {
        reporter = await this.prisma.user
          .findUnique({
            where: { email: candidateReporterId },
          })
          .catch(() => null);
      }
    }

    if (!reporter && dto.reporterEmail) {
      reporter = await this.prisma.user
        .findUnique({
          where: { email: dto.reporterEmail },
        })
        .catch(() => null);
    }

    const reporterId = reporter?.id || null;
    const reporterName =
      dto.reporterName ||
      [reporter?.firstName, reporter?.lastName].filter(Boolean).join(' ') ||
      (reporter?.email ? reporter.email : 'OpenClub Golfer');
    const reporterEmail = dto.reporterEmail || reporter?.email || null;

    // 2. Resolve Reported Golfer (Optional)
    let reported: any = null;
    const candidateReportedId = dto.reportedId?.trim();

    if (candidateReportedId) {
      reported = await this.prisma.user
        .findUnique({
          where: { id: candidateReportedId },
          include: { club: true },
        })
        .catch(() => null);

      if (!reported && candidateReportedId.includes('@')) {
        reported = await this.prisma.user
          .findUnique({
            where: { email: candidateReportedId },
            include: { club: true },
          })
          .catch(() => null);
      }
    }

    if (!reported && dto.reportedName) {
      const parts = dto.reportedName.trim().split(/\s+/);
      const first = parts[0];
      const last = parts.slice(1).join(' ');

      reported = await this.prisma.user
        .findFirst({
          where: {
            firstName: { equals: first, mode: 'insensitive' },
            ...(last
              ? { lastName: { equals: last, mode: 'insensitive' } }
              : {}),
          },
          include: { club: true },
        })
        .catch(() => null);
    }

    const reportedId = reported?.id || null;
    const reportedName =
      dto.reportedName ||
      [reported?.firstName, reported?.lastName].filter(Boolean).join(' ') ||
      'OpenClub Golfer';
    const reportedClub = dto.reportedClub || reported?.club?.name || null;
    const reportedHcp =
      dto.reportedHcp ||
      (reported?.handicap !== undefined && reported?.handicap !== null
        ? String(reported.handicap)
        : '0.0');

    // 3. Persist Report to Database without generating synthetic accounts
    const userReport = await this.prisma.userReport.create({
      data: {
        reporterId,
        reportedId,
        reportedName,
        reportedClub,
        reportedHcp,
        reporterName,
        reporterEmail,
        reason: dto.reason || 'Unspecified Infraction',
        details: dto.details || null,
        status: ReportStatus.PENDING,
      },
      include: {
        reporter: true,
        reported: {
          include: {
            club: true,
          },
        },
      },
    });

    this.logger.log(
      `Report successfully created: id=${userReport.id}, reportedId=${reportedId || 'unlinked'}`,
    );
    return this.formatReport(userReport, dto);
  }

  /**
   * Retrieves all reports for the Super Admin panel with mapped golfer metadata.
   */
  async findAllReports(statusFilter?: string) {
    const where: any = {};
    if (statusFilter && statusFilter !== 'ALL') {
      where.status = statusFilter;
    }

    const reports = await this.prisma.userReport.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        reporter: true,
        reported: {
          include: {
            club: true,
          },
        },
      },
    });

    return reports.map((r) => this.formatReport(r));
  }

  /**
   * Executes a moderation action on a report (SUSPEND, WARN, DISMISS).
   */
  async executeAction(reportId: string, dto: ReportActionDto, reqUser?: any) {
    const report = await this.prisma.userReport.findUnique({
      where: { id: reportId },
      include: { reported: true },
    });

    if (!report) {
      throw new NotFoundException(`Report with ID ${reportId} not found`);
    }

    if (dto.action === 'SUSPEND') {
      if (report.reportedId) {
        await this.prisma.user.update({
          where: { id: report.reportedId },
          data: { status: MemberStatus.SUSPENDED },
        });
        this.logger.log(
          `Suspended user ${report.reportedId} per report ${report.id}`,
        );
      } else {
        this.logger.log(
          `Action SUSPEND recorded on report ${report.id} for unlinked golfer (${report.reportedName || 'unregistered'})`,
        );
      }
    }

    const targetStatus =
      dto.action === 'DISMISS' ? ReportStatus.DISMISSED : ReportStatus.RESOLVED;

    const updated = await this.prisma.userReport.update({
      where: { id: reportId },
      data: {
        status: targetStatus,
        actionTaken: dto.action,
        actionNotes: dto.notes || null,
        resolvedAt: new Date(),
        resolvedBy: reqUser?.email || reqUser?.id || 'Super Admin',
      },
      include: {
        reporter: true,
        reported: {
          include: { club: true },
        },
      },
    });

    return this.formatReport(updated);
  }

  /**
   * Deletes a report cleanly from the database.
   */
  async deleteReport(id: string) {
    const report = await this.prisma.userReport.findUnique({
      where: { id },
    });

    if (!report) {
      throw new NotFoundException(`Report with ID ${id} not found`);
    }

    await this.prisma.userReport.delete({
      where: { id },
    });

    return { success: true, message: `Report ${id} deleted successfully` };
  }

  /**
   * Helper to format report records to the structure expected by the frontend.
   */
  private formatReport(r: any, dto?: CreateReportDto) {
    const reporterName =
      r.reporterName ||
      [r.reporter?.firstName, r.reporter?.lastName].filter(Boolean).join(' ') ||
      dto?.reporterName ||
      r.reporter?.email ||
      'OpenClub Golfer';

    const reportedName =
      r.reportedName ||
      [r.reported?.firstName, r.reported?.lastName].filter(Boolean).join(' ') ||
      dto?.reportedName ||
      r.reported?.email ||
      'OpenClub Golfer';

    const reportedClub =
      r.reportedClub ||
      r.reported?.club?.name ||
      dto?.reportedClub ||
      'OpenClub Golfer';

    const reportedHcp =
      r.reportedHcp ||
      (r.reported?.handicap !== undefined && r.reported?.handicap !== null
        ? Number(r.reported.handicap).toFixed(1)
        : dto?.reportedHcp || '0.0');

    return {
      id: r.id,
      reporterId: r.reporterId || null,
      reporterName,
      reporterEmail:
        r.reporterEmail ||
        r.reporter?.email ||
        dto?.reporterEmail ||
        'player@openclubos.com',
      reportedId: r.reportedId || null,
      reportedName,
      reportedPhoto: r.reported?.profilePhoto || null,
      reportedClub,
      reportedHcp,
      reportedUserStatus: r.reported?.status || MemberStatus.ACTIVE,
      reason: r.reason,
      details: r.details,
      status: r.status,
      actionTaken: r.actionTaken || 'NONE',
      actionNotes: r.actionNotes || null,
      createdAt:
        r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      resolvedAt: r.resolvedAt
        ? r.resolvedAt instanceof Date
          ? r.resolvedAt.toISOString()
          : r.resolvedAt
        : null,
      resolvedBy: r.resolvedBy || null,
    };
  }
}
