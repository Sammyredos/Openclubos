import { Body, Controller, Post } from '@nestjs/common';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { InvitePlayerDto } from './dto/invite-player.dto';
import { RegistrationsService } from './registrations.service';

@Controller('registrations')
@SkipClubGuard()
export class PublicRegistrationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @Post('public-entry')
  publicEntry(@Body() dto: InvitePlayerDto) {
    return this.registrationsService.publicEntry(dto);
  }
}
