import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Query,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CreateSubscriptionPlanDto,
  UpdateSubscriptionPlanDto,
} from './dto/subscription-plan.dto';
import { SubscriptionsService } from './subscriptions.service';

@Controller('subscriptions')
@SkipClubGuard()
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get('public-plans')
  async getPublicPlans() {
    const all = await this.subscriptionsService.findAll();
    return all
      .filter(
        (p) =>
          p.isActive &&
          String(p.targetAudience || 'ORGANIZER').toUpperCase() === 'ORGANIZER',
      )
      .map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        amount: p.amount,
        currency: p.currency,
        billingCycle: p.billingCycle,
        features: p.features,
      }));
  }

  @Get('plans')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async getPlans() {
    return this.subscriptionsService.findAll();
  }

  @Post('plans')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async createPlan(@Body() data: CreateSubscriptionPlanDto) {
    return this.subscriptionsService.create(data);
  }

  @Put('plans/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async updatePlan(
    @Param('id') id: string,
    @Body() data: UpdateSubscriptionPlanDto,
  ) {
    return this.subscriptionsService.update(id, data);
  }

  @Delete('plans/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async deletePlan(@Param('id') id: string) {
    return this.subscriptionsService.remove(id);
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminStats(@Query('type') type?: string) {
    return this.subscriptionsService.getAdminStats(type);
  }
}
