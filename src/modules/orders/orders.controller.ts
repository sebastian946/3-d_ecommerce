// ============================================
// src/modules/orders/orders.controller.ts
// ============================================

import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('orders')
@Controller('orders')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Crear orden de compra' })
  async create(
    @CurrentUser('id') buyerId: string,
    @Body() data: { productId: string; quantity: number },
  ) {
    return this.ordersService.create(buyerId, data);
  }

  @Get('purchases')
  @ApiOperation({ summary: 'Mis compras' })
  async myPurchases(@CurrentUser('id') buyerId: string) {
    return this.ordersService.findMyPurchases(buyerId);
  }

  @Get('sales')
  @ApiOperation({ summary: 'Mis ventas' })
  async mySales(@CurrentUser('id') sellerId: string) {
    return this.ordersService.findMySales(sellerId);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Actualizar estado de la orden' })
  async updateStatus(
    @Param('id') orderId: string,
    @CurrentUser('id') userId: string,
    @Body() data: { status: 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' },
  ) {
    return this.ordersService.updateStatus(orderId, userId, data.status);
  }
}
