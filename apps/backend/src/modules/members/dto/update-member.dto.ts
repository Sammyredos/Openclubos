import { PartialType } from '@nestjs/swagger';
import { UserRole, Gender, PlayerClassification } from '@prisma/client';
import { IsArray, IsEnum, IsOptional, IsString, IsNumber, Min, Max, IsBoolean } from 'class-validator';
import { CreateMemberDto } from './create-member.dto';

export class UpdateMemberDto extends PartialType(CreateMemberDto) {
  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsNumber()
  @Min(-10)
  @Max(54)
  handicap?: number;

  @IsOptional()
  @IsEnum(PlayerClassification)
  classification?: PlayerClassification;

  @IsOptional()
  @IsBoolean()
  isPro?: boolean;

  @IsOptional()
  @IsBoolean()
  isVerifiedPro?: boolean;

  @IsOptional()
  @IsString()
  proTourId?: string;

  @IsOptional()
  @IsString()
  proBio?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  proSpecialties?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(70)
  proExperienceYears?: number;

  @IsOptional()
  @IsString()
  managerScope?: string;
}
