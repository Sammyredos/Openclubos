import { ForbiddenException } from '@nestjs/common';
import { OrganizerAnalyticsController } from './organizer-analytics.controller';
import { SuperAdminDashboardService } from './super-admin-dashboard.service';

describe('OrganizerAnalyticsController (Tenant Isolation)', () => {
  let controller: OrganizerAnalyticsController;
  let dashboardService: { organizerAnalyticsOverview: jest.Mock };

  beforeEach(() => {
    dashboardService = {
      organizerAnalyticsOverview: jest.fn().mockResolvedValue({
        club: { id: 'club-a', name: 'Club A' },
        kpis: {},
      }),
    };
    controller = new OrganizerAnalyticsController(
      dashboardService as unknown as SuperAdminDashboardService,
    );
  });

  it('scopes analytics strictly to req.user.clubId', async () => {
    const req = { user: { id: 'u1', role: 'CLUB_ADMIN', clubId: 'club-a' } };
    const result = await controller.overview(req, 'Last 30 Days', undefined, undefined, 'All Formats');

    expect(dashboardService.organizerAnalyticsOverview).toHaveBeenCalledTimes(1);
    expect(dashboardService.organizerAnalyticsOverview).toHaveBeenCalledWith('club-a', {
      dateRange: 'Last 30 Days',
      startDate: undefined,
      endDate: undefined,
      format: 'All Formats',
    });
    expect(result.club?.id).toBe('club-a');
  });

  it('throws ForbiddenException when req.user.clubId is missing', () => {
    const req = { user: { id: 'u2', role: 'CLUB_ADMIN', clubId: null } };
    expect(() => controller.overview(req)).toThrow(ForbiddenException);
    expect(dashboardService.organizerAnalyticsOverview).not.toHaveBeenCalled();
  });
});
