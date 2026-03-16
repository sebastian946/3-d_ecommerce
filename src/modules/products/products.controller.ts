// ============================================
// src/modules/products/products.controller.ts
// ============================================

import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { CreateProductDto, UpdateProductDto, ProductFiltersDto } from './dto/products.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  // ─── Listar productos con filtros (público) ───
  @Get()
  @ApiOperation({ summary: 'Buscar productos con filtros' })
  async findAll(@Query() filters: ProductFiltersDto) {
    return this.productsService.findAll(filters);
  }

  // ─── Detalle de un producto (público) ───
  @Get(':id')
  @ApiOperation({ summary: 'Ver detalle de un producto con modelo 3D y hotspots' })
  async findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  // ─── Crear producto (solo vendedores) ───
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER', 'ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Crear nuevo producto' })
  @ApiResponse({ status: 201, description: 'Producto creado como borrador' })
  async create(
    @CurrentUser('id') sellerId: string,
    @Body() dto: CreateProductDto,
  ) {
    return this.productsService.create(sellerId, dto);
  }

  // ─── Actualizar producto ───
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Actualizar producto (solo el vendedor dueño)' })
  async update(
    @Param('id') id: string,
    @CurrentUser('id') sellerId: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, sellerId, dto);
  }

  // ─── Iniciar procesamiento 3D ───
  @Post(':id/process-3d')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Iniciar generación del modelo 3D a partir de las fotos subidas',
  })
  @ApiResponse({ status: 200, description: 'Procesamiento 3D encolado' })
  async startModel3D(
    @Param('id') id: string,
    @CurrentUser('id') sellerId: string,
  ) {
    return this.productsService.startModel3DProcessing(id, sellerId);
  }

  // ─── Eliminar producto (soft delete) ───
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Eliminar producto' })
  async remove(
    @Param('id') id: string,
    @CurrentUser('id') sellerId: string,
  ) {
    return this.productsService.remove(id, sellerId);
  }
}
