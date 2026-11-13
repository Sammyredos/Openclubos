import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';

export class CreateReportDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  reporterId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reporterName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  reporterEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  reportedId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reportedName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reportedClub?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  reportedHcp?: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  details?: string;
}
