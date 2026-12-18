import { IsEmail, IsString, MinLength, IsOptional, IsInt } from 'class-validator';
import { Type } from 'class-transformer';

export class RegisterOrganizationDto {
  @IsString()
  organizationName!: string;

  @IsString()
  organizationType!: string;

  @IsString()
  @IsOptional()
  customOrganizationType?: string;

  @IsString()
  @IsOptional()
  organizationLogo?: string;

  @IsString()
  adminFirstName!: string;

  @IsString()
  adminMiddleName!: string;

  @IsString()
  adminLastName!: string;

  @IsString()
  @IsOptional()
  adminGender?: string;

  @IsString()
  @IsOptional()
  adminPhone?: string;

  @IsEmail()
  adminEmail!: string;

  @IsString()
  @MinLength(8)
  adminPassword!: string;

  @IsString()
  @IsOptional()
  country?: string;

  @IsString()
  @IsOptional()
  state?: string;

  @IsString()
  @IsOptional()
  city?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsOptional()
  cacNumber?: string;

  @IsString()
  @IsOptional()
  cacCertificateUrl?: string;

  @IsString()
  @IsOptional()
  cacCertificateName?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  holesCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  yearEstablished?: number;

  @IsString()
  @IsOptional()
  clubOfficialName?: string;

  @IsString()
  @IsOptional()
  clubOfficialPhone?: string;
}
