import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class OverrideScoreDto {
  @IsInt()
  @Min(1)
  @Max(30)
  @IsOptional()
  strokes?: number;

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
  @MaxLength(500)
  @IsOptional()
  reason?: string;
}

