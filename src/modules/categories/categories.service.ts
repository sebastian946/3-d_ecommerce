// ============================================
// src/modules/categories/categories.service.ts
// ============================================

import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  // Obtener árbol completo de categorías
  async findAll() {
    const categories = await this.prisma.category.findMany({
      where: { parentId: null }, // Solo raíces
      include: {
        children: {
          include: {
            children: true, // Hasta 2 niveles de profundidad
            _count: { select: { products: true } },
          },
        },
        _count: { select: { products: true } },
      },
      orderBy: { name: 'asc' },
    });

    return categories;
  }

  // Obtener una categoría con sus productos
  async findBySlug(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        children: {
          select: { id: true, name: true, slug: true },
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!category) throw new NotFoundException('Categoría no encontrada');
    return category;
  }

  // Crear categoría (admin)
  async create(data: { name: string; slug: string; description?: string; parentId?: string }) {
    const existing = await this.prisma.category.findUnique({
      where: { slug: data.slug },
    });
    if (existing) throw new ConflictException('Ya existe una categoría con ese slug');

    return this.prisma.category.create({ data });
  }
}
