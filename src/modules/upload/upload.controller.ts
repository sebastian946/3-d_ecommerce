// ============================================
// src/modules/upload/upload.controller.ts
// ============================================

import {
  Controller,
  Post,
  Delete,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { UploadService } from './upload.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('upload')
@Controller('upload')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UploadController {
  constructor(private uploadService: UploadService) {}

  @Post('products/:productId/images')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Subir imágenes del producto para la reconstrucción 3D',
    description:
      'Acepta hasta 10 imágenes por request (máx 40 total). ' +
      'Formatos: JPEG, PNG, WebP. Se optimizan automáticamente.',
  })
  @UseInterceptors(FilesInterceptor('images', 10)) // Máx 10 archivos por request
  async uploadProductImages(
    @Param('productId') productId: string,
    @CurrentUser('id') sellerId: string,
    @UploadedFiles(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }), // 10MB
          new FileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/i }),
        ],
      }),
    )
    files: Express.Multer.File[],
  ) {
    return this.uploadService.uploadProductImages(productId, sellerId, files);
  }

  @Delete('images/:imageId')
  @ApiOperation({ summary: 'Eliminar una imagen del producto' })
  async deleteImage(
    @Param('imageId') imageId: string,
    @CurrentUser('id') sellerId: string,
  ) {
    return this.uploadService.deleteImage(imageId, sellerId);
  }
}
