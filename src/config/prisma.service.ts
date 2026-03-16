// ============================================
// src/config/prisma.service.ts
// ============================================
// Este servicio envuelve el cliente de Prisma para que NestJS
// pueda inyectarlo en cualquier módulo que lo necesite.

import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      // Configuración de logging: en desarrollo muestra las queries SQL
      log:
        process.env.NODE_ENV === 'development'
          ? ['query', 'info', 'warn', 'error']
          : ['error'],
    });
  }

  // Se conecta automáticamente cuando NestJS inicializa el módulo
  async onModuleInit() {
    await this.$connect();
    console.log('✅ Base de datos PostgreSQL conectada');
  }

  // Se desconecta limpiamente cuando la app se cierra
  async onModuleDestroy() {
    await this.$disconnect();
    console.log('🔌 Base de datos desconectada');
  }
}
