import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreateScoreDto {
  @IsInt()
  @Min(1)
  @Max(30)
  @IsNotEmpty()
  strokes: number;

  @IsInt()
  @Min(0)
  @Max(20)
  @IsOptional()
  putts?: number;

  @IsInt()
  @Min(0)
  @Max(10)
  @IsOptional()
  points?: number;

  @IsString()
  @IsUUID()
  @IsNotEmpty()
  holeId: string;

  @IsString()
  @IsUUID()
  @IsOptional()
  groupId?: string;

  @IsString()
  @IsUUID()
  @IsOptional()
  userId?: string; // Optional: used by admin to enter score for a player

  @IsString()
  @IsOptional()
  idempotencyKey?: string;
}
