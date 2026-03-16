// ============================================
// src/main.ts
// ============================================
// Punto de entrada de la aplicación.
// Configura CORS, validación global, Swagger y WebSockets.

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ─── Prefijo global de API ───
  app.setGlobalPrefix('api/v1');

  // ─── CORS ───
  // Permite conexiones desde tu frontend React
  app.enableCors({
    origin: [
      'http://localhost:3001',     // Frontend en desarrollo
      'http://localhost:5173',     // Vite dev server
      'https://tu-dominio.com',   // Producción
    ],
    credentials: true,
  });

  // ─── Validación global ───
  // Automáticamente valida los DTOs con class-validator
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,           // Elimina propiedades no decoradas
      forbidNonWhitelisted: true, // Error si envían propiedades extra
      transform: true,            // Transforma tipos automáticamente
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // ─── WebSocket Adapter ───
  // Configura Socket.IO como adaptador de WebSockets
  app.useWebSocketAdapter(new IoAdapter(app));

  // ─── Swagger / OpenAPI ───
  // Genera documentación interactiva en /api/docs
  const config = new DocumentBuilder()
    .setTitle('Marketplace 3D API')
    .setDescription(
      'API del marketplace con visualización 3D de productos, ' +
      'hotspots interactivos, y reconstrucción 3D desde fotografías.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('auth', 'Autenticación y registro')
    .addTag('users', 'Gestión de usuarios')
    .addTag('products', 'CRUD de productos')
    .addTag('hotspots', 'Etiquetas flotantes 3D')
    .addTag('orders', 'Órdenes de compra')
    .addTag('upload', 'Subida de imágenes y archivos')
    .addTag('notifications', 'Notificaciones en tiempo real')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  // ─── Iniciar servidor ───
  const port = process.env.PORT || 3000;
  await app.listen(port);

  console.log(`
  🚀 Servidor corriendo en: http://localhost:${port}
  📄 Swagger docs en:       http://localhost:${port}/api/docs
  🔌 WebSocket escuchando en: ws://localhost:${port}
  `);
}

bootstrap();
