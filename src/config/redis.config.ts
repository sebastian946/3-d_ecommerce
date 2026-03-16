// ============================================
// src/config/redis.config.ts
// ============================================
// Configuración de Redis para WebSockets y colas de trabajo.

import { registerAs } from '@nestjs/config';

export default registerAs('redis', () => ({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
}));
