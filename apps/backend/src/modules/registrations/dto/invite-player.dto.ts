import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class InvitePlayerDto {
  @IsString()
  @IsNotEmpty()
  tournamentId: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  firstName?: string;

  @IsString()
  @IsOptional()
  lastName?: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  gender?: string;

  @IsOptional()
  handicap?: number;

  @IsString()
  @IsOptional()
  homeClub?: string;

  @IsString()
  @IsOptional()
  classification?: string;

  @IsString()
  @IsOptional()
  playerType?: string;

  @IsString()
  @IsOptional()
  paymentStatus?: 'PAID' | 'UNPAID';

  @IsString()
  @IsOptional()
  paymentReference?: string;
}
