// ============================================
// src/modules/hotspots/hotspots.module.ts
// ============================================

import { Module } from '@nestjs/common';
import { HotspotsService } from './hotspots.service';
import { HotspotsController } from './hotspots.controller';

@Module({
  controllers: [HotspotsController],
  providers: [HotspotsService],
  exports: [HotspotsService],
})
export class HotspotsModule {}
