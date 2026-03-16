// ============================================
// src/app.module.ts
// ============================================
// Módulo raíz que conecta todo: base de datos, autenticación,
// WebSockets, colas de procesamiento y todos los módulos de negocio.

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';

// Configuración
import { PrismaModule } from './config/prisma.module';
import redisConfig from './config/redis.config';

// Módulos de la app
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ProductsModule } from './modules/products/products.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { HotspotsModule } from './modules/hotspots/hotspots.module';
import { OrdersModule } from './modules/orders/orders.module';
import { UploadModule } from './modules/upload/upload.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

@Module({
  imports: [
    // ─── Configuración global ───
    // Carga las variables de entorno desde .env
    ConfigModule.forRoot({
      isGlobal: true,
      load: [redisConfig],
    }),

    // ─── Base de datos ───
    // PrismaModule es @Global, así que PrismaService está
    // disponible en todos los módulos automáticamente
    PrismaModule,

    // ─── Colas de trabajo con Redis ───
    // Se usa para procesar modelos 3D en background
    BullModule.forRootAsync({
      useFactory: () => ({
        redis: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379', 10),
          password: process.env.REDIS_PASSWORD || undefined,
        },
      }),
    }),

    // ─── Módulos de negocio ───
    AuthModule,
    UsersModule,
    ProductsModule,
    CategoriesModule,
    HotspotsModule,
    OrdersModule,
    UploadModule,
    NotificationsModule,
  ],
})
export class AppModule {}
