// ============================================
// src/modules/upload/upload.service.ts
// ============================================
// Servicio de subida de imágenes. En producción, sube a S3/R2.
// Procesa las imágenes con Sharp para optimizarlas.

import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import * as sharp from 'sharp';
import { v4 as uuid } from 'uuid';

@Injectable()
export class UploadService {
  constructor(private prisma: PrismaService) {}

  // ─── SUBIR IMÁGENES DE UN PRODUCTO ───
  async uploadProductImages(
    productId: string,
    sellerId: string,
    files: Express.Multer.File[],
  ) {
    // Verificar propiedad del producto
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { images: true },
    });

    if (!product) throw new NotFoundException('Producto no encontrado');
    if (product.sellerId !== sellerId) {
      throw new ForbiddenException('No puedes subir imágenes a este producto');
    }

    const maxImages = parseInt(process.env.MAX_IMAGES_PER_PRODUCT || '40', 10);
    if (product.images.length + files.length > maxImages) {
      throw new BadRequestException(
        `Máximo ${maxImages} imágenes por producto. Ya tienes ${product.images.length}.`,
      );
    }

    const uploadedImages = [];
    const currentOrder = product.images.length;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      // Procesar imagen con Sharp (optimizar para web)
      const processedBuffer = await sharp(file.buffer)
        .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();

      const metadata = await sharp(processedBuffer).metadata();
      const fileKey = `products/${productId}/${uuid()}.webp`;

      // ═══════════════════════════════════════════
      // En producción: subir a S3/R2
      // ═══════════════════════════════════════════
      // const s3Response = await this.s3Client.send(new PutObjectCommand({
      //   Bucket: process.env.S3_BUCKET,
      //   Key: fileKey,
      //   Body: processedBuffer,
      //   ContentType: 'image/webp',
      // }));
      // const imageUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${fileKey}`;

      // Simulación:
      const imageUrl = `https://cdn.marketplace3d.com/${fileKey}`;

      // Guardar referencia en la BD
      const image = await this.prisma.productImage.create({
        data: {
          productId,
          url: imageUrl,
          key: fileKey,
          order: currentOrder + i,
          width: metadata.width,
          height: metadata.height,
          sizeBytes: processedBuffer.length,
        },
      });

      uploadedImages.push(image);
    }

    return {
      message: `${uploadedImages.length} imagen(es) subida(s) exitosamente`,
      images: uploadedImages,
      totalImages: product.images.length + uploadedImages.length,
    };
  }

  // ─── ELIMINAR IMAGEN ───
  async deleteImage(imageId: string, sellerId: string) {
    const image = await this.prisma.productImage.findUnique({
      where: { id: imageId },
      include: { product: { select: { sellerId: true } } },
    });

    if (!image) throw new NotFoundException('Imagen no encontrada');
    if (image.product.sellerId !== sellerId) {
      throw new ForbiddenException('No puedes eliminar esta imagen');
    }

    // En producción: también eliminar de S3
    // await this.s3Client.send(new DeleteObjectCommand({
    //   Bucket: process.env.S3_BUCKET,
    //   Key: image.key,
    // }));

    await this.prisma.productImage.delete({ where: { id: imageId } });
    return { message: 'Imagen eliminada' };
  }
}
