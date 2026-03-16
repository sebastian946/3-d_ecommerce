// ============================================
// src/modules/hotspots/dto/hotspots.dto.ts
// ============================================

import {
  IsString,
  IsNumber,
  IsEnum,
  IsOptional,
  IsInt,
  MinLength,
  MaxLength,
  IsUrl,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HotspotType } from '@prisma/client';

export class CreateHotspotDto {
  // Posición 3D donde se ubica el hotspot en el modelo
  @ApiProperty({ example: 0.5, description: 'Posición X en el modelo 3D' })
  @IsNumber()
  positionX: number;

  @ApiProperty({ example: 1.2, description: 'Posición Y en el modelo 3D' })
  @IsNumber()
  positionY: number;

  @ApiProperty({ example: -0.3, description: 'Posición Z en el modelo 3D' })
  @IsNumber()
  positionZ: number;

  // Normal de la superficie (opcional, para orientar el ícono)
  @ApiPropertyOptional({ example: 0 })
  @IsOptional() @IsNumber()
  normalX?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional() @IsNumber()
  normalY?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional() @IsNumber()
  normalZ?: number;

  // Contenido
  @ApiProperty({
    enum: HotspotType,
    example: 'DEFECT',
    description: 'DEFECT=defecto, FEATURE=característica, SPECIFICATION=spec, NOTE=nota',
  })
  @IsEnum(HotspotType)
  type: HotspotType;

  @ApiProperty({ example: 'Rayón en la carcasa trasera' })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  title: string;

  @ApiPropertyOptional({
    example: 'Rayón leve de 2cm en la esquina superior derecha de la carcasa',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    example: 'https://cdn.marketplace3d.com/hotspots/detalle-rayon.jpg',
  })
  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @ApiPropertyOptional({ example: 0, description: 'Orden de visualización' })
  @IsOptional()
  @IsInt()
  order?: number;
}

export class UpdateHotspotDto {
  @IsOptional() @IsNumber() positionX?: number;
  @IsOptional() @IsNumber() positionY?: number;
  @IsOptional() @IsNumber() positionZ?: number;
  @IsOptional() @IsEnum(HotspotType) type?: HotspotType;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(100) title?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsUrl() imageUrl?: string;
  @IsOptional() @IsInt() order?: number;
}
