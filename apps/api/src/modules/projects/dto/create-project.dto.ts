import { IsString, MaxLength, Matches, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateProjectDto {
  @ApiProperty({ example: 'DevTaskHub Backend' })
  @IsString()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'DTH', description: '2–10 uppercase letters used as task prefix' })
  @IsString()
  @MaxLength(10)
  @Matches(/^[A-Z0-9]+$/, { message: 'key must be uppercase alphanumeric' })
  key: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}
