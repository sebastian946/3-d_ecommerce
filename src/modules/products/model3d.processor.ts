// ============================================
// src/modules/products/model3d.processor.ts
// ============================================
// Worker de BullMQ que procesa los modelos 3D en background.
// Cuando el vendedor sube las fotos y da "Generar 3D",
// este processor toma el trabajo de la cola y:
//   1. Llama al microservicio Python de reconstrucción 3D
//   2. Actualiza el estado en la base de datos
//   3. Notifica al vendedor por WebSocket cuando termina

import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { PrismaService } from '../../config/prisma.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';

interface Model3DJobData {
  productId: string;
  sellerId: string;
  model3dId: string;
  imageUrls: string[];
}

@Processor('model-3d-processing')
export class Model3DProcessor {
  private readonly logger = new Logger(Model3DProcessor.name);

  constructor(
    private prisma: PrismaService,
    private notificationsGateway: NotificationsGateway,
  ) {}

  @Process('process-model')
  async handleModelProcessing(job: Job<Model3DJobData>) {
    const { productId, sellerId, model3dId, imageUrls } = job.data;
    const startTime = Date.now();

    this.logger.log(
      `🔄 Procesando modelo 3D para producto ${productId} (${imageUrls.length} imágenes)`,
    );

    try {
      // ─── Paso 1: Marcar como PROCESSING ───
      await this.prisma.model3D.update({
        where: { id: model3dId },
        data: { status: 'PROCESSING' },
      });

      // Notificar al vendedor que el procesamiento empezó
      this.notificationsGateway.sendToUser(sellerId, 'model3d:processing', {
        productId,
        status: 'PROCESSING',
        message: 'Tu modelo 3D se está generando...',
      });

      // ─── Paso 2: Llamar al microservicio de reconstrucción 3D ───
      // En producción, esto sería una llamada HTTP al servicio Python:
      //
      //   const response = await fetch(process.env.RECONSTRUCTION_SERVICE_URL + '/reconstruct', {
      //     method: 'POST',
      //     headers: { 'Content-Type': 'application/json' },
      //     body: JSON.stringify({
      //       productId,
      //       imageUrls,
      //       outputFormat: 'glb',
      //       quality: 'high',
      //     }),
      //   });
      //   const result = await response.json();
      //   // result = { modelUrl: "https://s3.../model.glb", modelKey: "models/xxx.glb", vertexCount: 15000 }
      //
      // Por ahora simulamos el procesamiento:
      await this.simulateProcessing(job);

      const processingTimeMs = Date.now() - startTime;

      // ─── Paso 3: Actualizar con el resultado ───
      await this.prisma.model3D.update({
        where: { id: model3dId },
        data: {
          status: 'COMPLETED',
          modelUrl: `https://cdn.marketplace3d.com/models/${productId}.glb`,
          modelKey: `models/${productId}.glb`,
          thumbnailUrl: `https://cdn.marketplace3d.com/thumbnails/${productId}.webp`,
          processingMethod: 'gaussian_splatting',
          processingTimeMs,
          vertexCount: 15000, // Vendría del servicio real
          fileSizeBytes: 2500000, // ~2.5MB
        },
      });

      // Activar el producto automáticamente
      await this.prisma.product.update({
        where: { id: productId },
        data: { status: 'ACTIVE' },
      });

      // ─── Paso 4: Notificar al vendedor por WebSocket ───
      this.notificationsGateway.sendToUser(sellerId, 'model3d:completed', {
        productId,
        status: 'COMPLETED',
        message: '¡Tu modelo 3D está listo! Tu producto ya está publicado.',
        processingTimeMs,
      });

      // También crear notificación persistente en la BD
      await this.prisma.notification.create({
        data: {
          userId: sellerId,
          type: 'MODEL_3D_READY',
          title: 'Modelo 3D listo',
          body: 'Tu producto ya tiene visualización 3D y está publicado.',
          data: { productId },
        },
      });

      this.logger.log(
        `✅ Modelo 3D completado para producto ${productId} en ${processingTimeMs}ms`,
      );
    } catch (error) {
      this.logger.error(
        `❌ Error procesando modelo 3D para producto ${productId}:`,
        error,
      );

      // Marcar como fallido
      await this.prisma.model3D.update({
        where: { id: model3dId },
        data: {
          status: 'FAILED',
          errorMessage: error.message || 'Error desconocido en el procesamiento',
        },
      });

      await this.prisma.product.update({
        where: { id: productId },
        data: { status: 'DRAFT' },
      });

      // Notificar el error al vendedor
      this.notificationsGateway.sendToUser(sellerId, 'model3d:failed', {
        productId,
        status: 'FAILED',
        message: 'Hubo un error generando tu modelo 3D. Intenta de nuevo.',
        error: error.message,
      });

      await this.prisma.notification.create({
        data: {
          userId: sellerId,
          type: 'MODEL_3D_FAILED',
          title: 'Error en modelo 3D',
          body: 'No pudimos generar el modelo 3D. Intenta subir más fotos con mejor iluminación.',
          data: { productId, error: error.message },
        },
      });

      throw error; // BullMQ reintentará según la config
    }
  }

  // Simulación del procesamiento (reemplazar con servicio real)
  private async simulateProcessing(job: Job): Promise<void> {
    const steps = [
      { progress: 10, msg: 'Analizando imágenes...' },
      { progress: 30, msg: 'Detectando puntos clave...' },
      { progress: 50, msg: 'Generando nube de puntos...' },
      { progress: 70, msg: 'Construyendo malla 3D...' },
      { progress: 85, msg: 'Aplicando texturas...' },
      { progress: 95, msg: 'Optimizando modelo...' },
      { progress: 100, msg: 'Finalizando...' },
    ];

    for (const step of steps) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await job.progress(step.progress);
      this.logger.log(`  ${step.progress}% - ${step.msg}`);
    }
  }
}
