// ============================================
// src/modules/products/products.service.ts
// ============================================
// Servicio principal de productos. Maneja el CRUD completo,
// búsqueda con filtros y la cola de procesamiento 3D.

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../config/prisma.service';
import {
  CreateProductDto,
  UpdateProductDto,
  ProductFiltersDto,
} from './dto/products.dto';

@Injectable()
export class ProductsService {
  constructor(
    private prisma: PrismaService,
    @InjectQueue('model-3d-processing') private model3dQueue: Queue,
  ) {}

  // ─── CREAR PRODUCTO ───
  async create(sellerId: string, dto: CreateProductDto) {
    const product = await this.prisma.product.create({
      data: {
        sellerId,
        categoryId: dto.categoryId,
        title: dto.title,
        description: dto.description,
        price: dto.price,
        currency: dto.currency || 'USD',
        condition: dto.condition,
        quantity: dto.quantity || 1,
        status: 'DRAFT', // Empieza como borrador hasta que suba fotos
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        seller: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true },
        },
      },
    });

    return product;
  }

  // ─── BUSCAR PRODUCTOS CON FILTROS ───
  async findAll(filters: ProductFiltersDto) {
    const where: Prisma.ProductWhereInput = {
      status: 'ACTIVE', // Solo mostrar productos publicados
    };

    // Búsqueda por texto
    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    // Filtro por categoría
    if (filters.categoryId) {
      where.categoryId = filters.categoryId;
    }

    // Filtro por condición
    if (filters.condition) {
      where.condition = filters.condition;
    }

    // Filtro por rango de precio
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      where.price = {};
      if (filters.minPrice !== undefined) where.price.gte = filters.minPrice;
      if (filters.maxPrice !== undefined) where.price.lte = filters.maxPrice;
    }

    // Ordenamiento
    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' };
    switch (filters.sortBy) {
      case 'price_asc':
        orderBy = { price: 'asc' };
        break;
      case 'price_desc':
        orderBy = { price: 'desc' };
        break;
      case 'popular':
        orderBy = { views: 'desc' };
        break;
      case 'newest':
      default:
        orderBy = { createdAt: 'desc' };
    }

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip: filters.offset || 0,
        take: filters.limit || 20,
        select: {
          id: true,
          title: true,
          price: true,
          currency: true,
          condition: true,
          views: true,
          createdAt: true,
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              sellerRating: true,
            },
          },
          category: { select: { id: true, name: true, slug: true } },
          images: {
            take: 1,
            orderBy: { order: 'asc' },
            select: { url: true },
          },
          model3d: {
            select: { status: true, thumbnailUrl: true },
          },
          _count: { select: { favorites: true } },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: products,
      total,
      limit: filters.limit || 20,
      offset: filters.offset || 0,
    };
  }

  // ─── DETALLE DE UN PRODUCTO (con modelo 3D y hotspots) ───
  async findOne(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: {
        seller: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            sellerRating: true,
            totalSales: true,
            isVerified: true,
          },
        },
        category: true,
        images: { orderBy: { order: 'asc' } },
        // ⭐ Incluir el modelo 3D
        model3d: true,
        // ⭐ Incluir los hotspots (etiquetas flotantes)
        hotspots: { orderBy: { order: 'asc' } },
        reviews: {
          include: {
            user: {
              select: { id: true, firstName: true, avatarUrl: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        _count: { select: { favorites: true, reviews: true } },
      },
    });

    if (!product || product.status === 'REMOVED') {
      throw new NotFoundException('Producto no encontrado');
    }

    // Incrementar vistas
    await this.prisma.product.update({
      where: { id: productId },
      data: { views: { increment: 1 } },
    });

    return product;
  }

  // ─── ACTUALIZAR PRODUCTO ───
  async update(productId: string, sellerId: string, dto: UpdateProductDto) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) throw new NotFoundException('Producto no encontrado');
    if (product.sellerId !== sellerId) {
      throw new ForbiddenException('No puedes editar este producto');
    }

    return this.prisma.product.update({
      where: { id: productId },
      data: dto,
      include: {
        category: true,
        images: { orderBy: { order: 'asc' } },
        model3d: true,
        hotspots: true,
      },
    });
  }

  // ─── INICIAR PROCESAMIENTO 3D ───
  // Se llama después de que el vendedor suba todas las fotos.
  // Encola el trabajo para que un worker lo procese en background.
  async startModel3DProcessing(productId: string, sellerId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { images: true },
    });

    if (!product) throw new NotFoundException('Producto no encontrado');
    if (product.sellerId !== sellerId) {
      throw new ForbiddenException('No puedes procesar este producto');
    }
    if (product.images.length < 5) {
      throw new ForbiddenException(
        'Necesitas al menos 5 imágenes para generar el modelo 3D',
      );
    }

    // Crear registro del modelo 3D en estado QUEUED
    const model3d = await this.prisma.model3D.upsert({
      where: { productId },
      create: {
        productId,
        modelUrl: '',   // Se llena cuando termine el procesamiento
        modelKey: '',
        status: 'QUEUED',
        imageCount: product.images.length,
      },
      update: {
        status: 'QUEUED',
        errorMessage: null,
        imageCount: product.images.length,
      },
    });

    // Actualizar estado del producto
    await this.prisma.product.update({
      where: { id: productId },
      data: { status: 'PROCESSING_3D' },
    });

    // ⭐ Encolar el trabajo en Redis con BullMQ
    // El worker (Model3DProcessor) lo procesará en background
    await this.model3dQueue.add(
      'process-model',
      {
        productId,
        sellerId,
        model3dId: model3d.id,
        imageUrls: product.images.map((img) => img.url),
      },
      {
        attempts: 3,             // Reintentar 3 veces si falla
        backoff: {
          type: 'exponential',
          delay: 5000,           // 5s, 10s, 20s entre reintentos
        },
        removeOnComplete: true,
      },
    );

    return {
      message: 'Procesamiento 3D iniciado',
      model3dId: model3d.id,
      status: 'QUEUED',
    };
  }

  // ─── ELIMINAR PRODUCTO ───
  async remove(productId: string, sellerId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) throw new NotFoundException('Producto no encontrado');
    if (product.sellerId !== sellerId) {
      throw new ForbiddenException('No puedes eliminar este producto');
    }

    // Soft delete: cambiar status en vez de borrar
    await this.prisma.product.update({
      where: { id: productId },
      data: { status: 'REMOVED' },
    });

    return { message: 'Producto eliminado' };
  }
}
