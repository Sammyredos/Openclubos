import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Request,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { UserRole } from '@prisma/client';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @SkipClubGuard()
  create(@Request() req: any, @Body() createCourseDto: CreateCourseDto) {
    return this.coursesService.create(createCourseDto, req.user);
  }

  @Get('public')
  @Header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
  @SkipClubGuard()
  findAllPublic(@Query('skip') skip?: string, @Query('take') take?: string) {
    return this.coursesService.findAll({
      skip: skip ? parseInt(skip, 10) : undefined,
      take: take ? parseInt(take, 10) : 500,
    });
  }

  @Get()
  @SkipClubGuard()
  findAll(
    @Request() req: any,
    @Query('skip') skip?: string,
    @Query('take') take?: string,
  ) {
    return this.coursesService.findAll({
      skip: skip ? parseInt(skip, 10) : undefined,
      take: take ? parseInt(take, 10) : 500,
    });
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @SkipClubGuard()
  findAllPaged(
    @Request() req: any,
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('search') search?: string,
    @Query('country') country?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('includeStats') includeStats?: string,
  ) {
    return this.coursesService.findAllAdmin({
      skip: skip ? parseInt(skip) : undefined,
      take: take ? parseInt(take) : undefined,
      search,
      country,
      status,
      type,
      includeStats: includeStats !== 'false',
    });
  }

  @Get(':id/logo')
  @SkipClubGuard()
  async getLogo(
    @Request() req: any,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const logo = await this.coursesService.getCourseLogo(id);
    if (!logo) {
      return res.status(404).end();
    }
    if (logo.redirectUrl) {
      return res.redirect(302, logo.redirectUrl);
    }
    if (logo.etag && req.headers?.['if-none-match'] === logo.etag) {
      return res.status(304).end();
    }
    if (logo.etag) {
      res.setHeader('ETag', logo.etag);
    }
    res.setHeader('Cache-Control', 'public, max-age=86400, must-revalidate');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Type', logo.contentType || 'image/webp');
    return res.send(logo.buffer);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @SkipClubGuard()
  async findOne(@Request() req: any, @Param('id') id: string) {
    return this.coursesService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @SkipClubGuard()
  async update(
    @Request() req: any,
    @Param('id') id: string,
    @Body() updateCourseDto: UpdateCourseDto,
  ) {
    return this.coursesService.update(id, updateCourseDto, req.user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @SkipClubGuard()
  async remove(@Request() req: any, @Param('id') id: string) {
    return this.coursesService.remove(id, req.user);
  }
}
