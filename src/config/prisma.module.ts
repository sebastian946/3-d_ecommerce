// ============================================
// src/config/prisma.module.ts
// ============================================
// Módulo global que hace disponible PrismaService en toda la app
// sin necesidad de importarlo en cada módulo individual.

import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global() // Esto hace que PrismaService esté disponible en TODA la app
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
