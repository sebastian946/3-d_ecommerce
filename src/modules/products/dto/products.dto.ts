// ============================================
// src/modules/products/dto/products.dto.ts
// ============================================

import {
  IsString,
  IsNumber,
  IsEnum,
  IsOptional,
  IsUUID,
  Min,
  Max,
  IsInt,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductCondition } from '@prisma/client';
import { Type } from 'class-transformer';

// ─── Crear Producto ───
export class CreateProductDto {
  @ApiProperty({ example: 'iPhone 14 Pro Max 256GB' })
  @IsString()
  @MinLength(5)
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'iPhone 14 Pro Max en excelente estado, con caja original...' })
  @IsString()
  @MinLength(20)
  @MaxLength(5000)
  description: string;

  @ApiProperty({ example: 899.99 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  price: number;

  @ApiPropertyOptional({ example: 'USD', default: 'USD' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiProperty({ enum: ProductCondition, example: 'LIKE_NEW' })
  @IsEnum(ProductCondition)
  condition: ProductCondition;

  @ApiProperty({ example: 'uuid-de-la-categoria' })
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;
}

// ─── Actualizar Producto ───
export class UpdateProductDto {
  @IsOptional() @IsString() @MinLength(5) @MaxLength(200)
  title?: string;

  @IsOptional() @IsString() @MinLength(20) @MaxLength(5000)
  description?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01)
  price?: number;

  @IsOptional() @IsEnum(ProductCondition)
  condition?: ProductCondition;

  @IsOptional() @IsUUID()
  categoryId?: string;
}

// ─── Filtros de búsqueda ───
export class ProductFiltersDto {
  @IsOptional() @IsString()
  search?: string;

  @IsOptional() @IsUUID()
  categoryId?: string;

  @IsOptional() @IsEnum(ProductCondition)
  condition?: ProductCondition;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  minPrice?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  maxPrice?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number = 20;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  offset?: number = 0;

  @IsOptional() @IsString()
  sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'popular';
}
