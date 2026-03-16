// ============================================
// src/common/decorators/current-user.decorator.ts
// ============================================
// Decorador que extrae el usuario autenticado del request.
// Uso: @CurrentUser() user en los parámetros del controller.

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    // Si se pasa un campo específico: @CurrentUser('id')
    if (data) {
      return user?.[data];
    }

    return user;
  },
);
