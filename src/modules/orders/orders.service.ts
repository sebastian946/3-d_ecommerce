// ============================================
// src/modules/orders/orders.service.ts
// ============================================

import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private notificationsGateway: NotificationsGateway,
  ) {}

  // ─── CREAR ORDEN ───
  async create(buyerId: string, data: { productId: string; quantity: number }) {
    // Buscar producto
    const product = await this.prisma.product.findUnique({
      where: { id: data.productId },
      include: {
        seller: { select: { id: true, firstName: true } },
      },
    });

    if (!product || product.status !== 'ACTIVE') {
      throw new NotFoundException('Producto no disponible');
    }

    if (product.sellerId === buyerId) {
      throw new BadRequestException('No puedes comprar tu propio producto');
    }

    if (data.quantity > product.quantity) {
      throw new BadRequestException(
        `Solo hay ${product.quantity} unidad(es) disponible(s)`,
      );
    }

    // Crear la orden dentro de una transacción
    const order = await this.prisma.$transaction(async (tx) => {
      // 1. Crear la orden
      const newOrder = await tx.order.create({
        data: {
          buyerId,
          sellerId: product.sellerId,
          totalAmount: Number(product.price) * data.quantity,
          currency: product.currency,
          items: {
            create: {
              productId: product.id,
              quantity: data.quantity,
              unitPrice: product.price,
            },
          },
        },
        include: {
          items: {
            include: {
              product: {
                select: { id: true, title: true, price: true },
              },
            },
          },
          buyer: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      });

      // 2. Reducir stock del producto
      await tx.product.update({
        where: { id: product.id },
        data: {
          quantity: { decrement: data.quantity },
          // Si se agotó, marcar como vendido
          ...(product.quantity - data.quantity <= 0
            ? { status: 'SOLD' }
            : {}),
        },
      });

      return newOrder;
    });

    // 3. Notificar al vendedor en tiempo real
    await this.notificationsService.createAndSend({
      userId: product.sellerId,
      type: 'ORDER_CREATED',
      title: '¡Nueva venta!',
      body: `${order.buyer.firstName} compró "${product.title}"`,
      data: { orderId: order.id, productId: product.id },
    });

    return order;
  }

  // ─── MIS COMPRAS (como comprador) ───
  async findMyPurchases(buyerId: string) {
    return this.prisma.order.findMany({
      where: { buyerId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                images: { take: 1, orderBy: { order: 'asc' } },
              },
            },
          },
        },
        seller: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ─── MIS VENTAS (como vendedor) ───
  async findMySales(sellerId: string) {
    return this.prisma.order.findMany({
      where: { sellerId },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, title: true },
            },
          },
        },
        buyer: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ─── ACTUALIZAR ESTADO DE LA ORDEN ───
  async updateStatus(
    orderId: string,
    userId: string,
    newStatus: 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED',
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        buyer: { select: { id: true, firstName: true } },
        seller: { select: { id: true, firstName: true } },
      },
    });

    if (!order) throw new NotFoundException('Orden no encontrada');

    // Solo el comprador o vendedor involucrado puede actualizar
    if (order.buyerId !== userId && order.sellerId !== userId) {
      throw new ForbiddenException('No tienes acceso a esta orden');
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: newStatus },
    });

    // Notificar a la otra parte
    const recipientId =
      userId === order.buyerId ? order.sellerId : order.buyerId;

    const statusMessages: Record<string, string> = {
      PAID: 'El pago ha sido confirmado',
      SHIPPED: 'El producto ha sido enviado',
      DELIVERED: 'El producto fue entregado',
      CANCELLED: 'La orden ha sido cancelada',
    };

    await this.notificationsService.createAndSend({
      userId: recipientId,
      type: 'ORDER_UPDATED',
      title: `Orden actualizada: ${newStatus}`,
      body: statusMessages[newStatus] || 'Estado actualizado',
      data: { orderId: order.id },
    });

    // También enviar por WebSocket para actualización instantánea
    this.notificationsGateway.sendToUser(recipientId, 'order:updated', {
      orderId: order.id,
      status: newStatus,
      message: statusMessages[newStatus],
    });

    return updated;
  }
}
