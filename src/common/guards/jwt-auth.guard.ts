// ============================================
// src/common/guards/jwt-auth.guard.ts
// ============================================
// Guard que protege rutas. Solo usuarios autenticados pueden acceder.

import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
