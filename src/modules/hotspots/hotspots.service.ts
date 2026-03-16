// ============================================
// src/modules/hotspots/hotspots.service.ts
// ============================================
// Servicio para gestionar los hotspots (etiquetas flotantes)
// que el vendedor coloca sobre el modelo 3D del producto.

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { CreateHotspotDto, UpdateHotspotDto } from './dto/hotspots.dto';

@Injectable()
export class HotspotsService {
  constructor(private prisma: PrismaService) {}

  // ─── CREAR HOTSPOT ───
  // El vendedor hace clic en un punto del modelo 3D y el frontend
  // envía las coordenadas (positionX, positionY, positionZ)
  async create(productId: string, sellerId: string, dto: CreateHotspotDto) {
    // Verificar que el producto pertenece al vendedor
    await this.verifyOwnership(productId, sellerId);

    const hotspot = await this.prisma.hotspot.create({
      data: {
        productId,
        positionX: dto.positionX,
        positionY: dto.positionY,
        positionZ: dto.positionZ,
        normalX: dto.normalX,
        normalY: dto.normalY,
        normalZ: dto.normalZ,
        type: dto.type,
        title: dto.title,
        description: dto.description,
        imageUrl: dto.imageUrl,
        order: dto.order || 0,
      },
    });

    return hotspot;
  }

  // ─── LISTAR HOTSPOTS DE UN PRODUCTO ───
  async findByProduct(productId: string) {
    return this.prisma.hotspot.findMany({
      where: { productId },
      orderBy: { order: 'asc' },
    });
  }

  // ─── ACTUALIZAR HOTSPOT ───
  async update(
    hotspotId: string,
    sellerId: string,
    dto: UpdateHotspotDto,
  ) {
    const hotspot = await this.prisma.hotspot.findUnique({
      where: { id: hotspotId },
      include: { product: { select: { sellerId: true } } },
    });

    if (!hotspot) throw new NotFoundException('Hotspot no encontrado');
    if (hotspot.product.sellerId !== sellerId) {
      throw new ForbiddenException('No puedes editar este hotspot');
    }

    return this.prisma.hotspot.update({
      where: { id: hotspotId },
      data: dto,
    });
  }

  // ─── ELIMINAR HOTSPOT ───
  async remove(hotspotId: string, sellerId: string) {
    const hotspot = await this.prisma.hotspot.findUnique({
      where: { id: hotspotId },
      include: { product: { select: { sellerId: true } } },
    });

    if (!hotspot) throw new NotFoundException('Hotspot no encontrado');
    if (hotspot.product.sellerId !== sellerId) {
      throw new ForbiddenException('No puedes eliminar este hotspot');
    }

    await this.prisma.hotspot.delete({ where: { id: hotspotId } });
    return { message: 'Hotspot eliminado' };
  }

  // ─── REORDENAR HOTSPOTS ───
  async reorder(
    productId: string,
    sellerId: string,
    hotspotIds: string[],
  ) {
    await this.verifyOwnership(productId, sellerId);

    // Actualizar el orden de cada hotspot en una transacción
    await this.prisma.$transaction(
      hotspotIds.map((id, index) =>
        this.prisma.hotspot.update({
          where: { id },
          data: { order: index },
        }),
      ),
    );

    return this.findByProduct(productId);
  }

  // ─── Helper: Verificar que el producto pertenece al vendedor ───
  private async verifyOwnership(productId: string, sellerId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { sellerId: true },
    });

    if (!product) throw new NotFoundException('Producto no encontrado');
    if (product.sellerId !== sellerId) {
      throw new ForbiddenException('No tienes permisos sobre este producto');
    }
  }
}
