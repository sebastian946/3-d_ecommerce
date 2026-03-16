// ============================================
// src/modules/hotspots/hotspots.controller.ts
// ============================================

import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { HotspotsService } from './hotspots.service';
import { CreateHotspotDto, UpdateHotspotDto } from './dto/hotspots.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('hotspots')
@Controller('products/:productId/hotspots')
export class HotspotsController {
  constructor(private hotspotsService: HotspotsService) {}

  // ─── Listar hotspots de un producto (público) ───
  @Get()
  @ApiOperation({ summary: 'Obtener todos los hotspots de un producto' })
  async findAll(@Param('productId') productId: string) {
    return this.hotspotsService.findByProduct(productId);
  }

  // ─── Crear hotspot (solo vendedor dueño) ───
  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Agregar etiqueta flotante al modelo 3D',
    description:
      'El vendedor hace clic en un punto del modelo 3D y crea un hotspot ' +
      'con la posición 3D, tipo (defecto, característica, etc.) y descripción.',
  })
  async create(
    @Param('productId') productId: string,
    @CurrentUser('id') sellerId: string,
    @Body() dto: CreateHotspotDto,
  ) {
    return this.hotspotsService.create(productId, sellerId, dto);
  }

  // ─── Actualizar hotspot ───
  @Patch(':hotspotId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Actualizar un hotspot' })
  async update(
    @Param('hotspotId') hotspotId: string,
    @CurrentUser('id') sellerId: string,
    @Body() dto: UpdateHotspotDto,
  ) {
    return this.hotspotsService.update(hotspotId, sellerId, dto);
  }

  // ─── Eliminar hotspot ───
  @Delete(':hotspotId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Eliminar un hotspot' })
  async remove(
    @Param('hotspotId') hotspotId: string,
    @CurrentUser('id') sellerId: string,
  ) {
    return this.hotspotsService.remove(hotspotId, sellerId);
  }

  // ─── Reordenar hotspots ───
  @Post('reorder')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reordenar los hotspots' })
  async reorder(
    @Param('productId') productId: string,
    @CurrentUser('id') sellerId: string,
    @Body() body: { hotspotIds: string[] },
  ) {
    return this.hotspotsService.reorder(productId, sellerId, body.hotspotIds);
  }
}
