// ============================================
// src/modules/products/products.module.ts
// ============================================

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { Model3DProcessor } from './model3d.processor';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    // Cola de procesamiento para modelos 3D
    BullModule.registerQueue({
      name: 'model-3d-processing',
    }),
    NotificationsModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService, Model3DProcessor],
  exports: [ProductsService],
})
export class ProductsModule {}
