// ============================================
// prisma/seed.ts
// ============================================
// Ejecutar con: npx ts-node prisma/seed.ts
// Carga datos iniciales: categorías, un admin y un vendedor de prueba.

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed de la base de datos...\n');

  // ─── CATEGORÍAS ───
  const electronics = await prisma.category.create({
    data: {
      name: 'Electrónica',
      slug: 'electronica',
      description: 'Dispositivos electrónicos y tecnología',
      children: {
        create: [
          { name: 'Celulares', slug: 'celulares', description: 'Smartphones y accesorios' },
          { name: 'Laptops', slug: 'laptops', description: 'Computadoras portátiles' },
          { name: 'Tablets', slug: 'tablets', description: 'Tablets y e-readers' },
          { name: 'Audio', slug: 'audio', description: 'Audífonos, bocinas, micrófonos' },
          { name: 'Cámaras', slug: 'camaras', description: 'Cámaras fotográficas y de video' },
          { name: 'Consolas', slug: 'consolas', description: 'Consolas de videojuegos' },
        ],
      },
    },
  });

  await prisma.category.create({
    data: {
      name: 'Hogar',
      slug: 'hogar',
      description: 'Artículos para el hogar',
      children: {
        create: [
          { name: 'Muebles', slug: 'muebles' },
          { name: 'Decoración', slug: 'decoracion' },
          { name: 'Electrodomésticos', slug: 'electrodomesticos' },
        ],
      },
    },
  });

  await prisma.category.create({
    data: {
      name: 'Moda',
      slug: 'moda',
      description: 'Ropa, zapatos y accesorios',
      children: {
        create: [
          { name: 'Ropa', slug: 'ropa' },
          { name: 'Zapatos', slug: 'zapatos' },
          { name: 'Accesorios', slug: 'accesorios-moda' },
          { name: 'Relojes', slug: 'relojes' },
        ],
      },
    },
  });

  await prisma.category.create({
    data: {
      name: 'Deportes',
      slug: 'deportes',
      description: 'Artículos deportivos',
      children: {
        create: [
          { name: 'Bicicletas', slug: 'bicicletas' },
          { name: 'Fitness', slug: 'fitness' },
        ],
      },
    },
  });

  await prisma.category.create({
    data: {
      name: 'Vehículos',
      slug: 'vehiculos',
      description: 'Vehículos y autopartes',
      children: {
        create: [
          { name: 'Autos', slug: 'autos' },
          { name: 'Motos', slug: 'motos' },
          { name: 'Autopartes', slug: 'autopartes' },
        ],
      },
    },
  });

  console.log('✅ Categorías creadas');

  // ─── USUARIOS DE PRUEBA ───
  const passwordHash = await bcrypt.hash('Test12345!', 12);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@marketplace3d.com',
      passwordHash,
      firstName: 'Admin',
      lastName: 'Sistema',
      role: 'ADMIN',
      isVerified: true,
    },
  });

  const seller = await prisma.user.create({
    data: {
      email: 'vendedor@test.com',
      passwordHash,
      firstName: 'Carlos',
      lastName: 'Vendedor',
      role: 'SELLER',
      isVerified: true,
      sellerRating: 4.5,
      totalSales: 25,
      address: {
        create: {
          street: 'Calle 100 #15-20',
          city: 'Bogotá',
          state: 'Cundinamarca',
          country: 'Colombia',
          zipCode: '110111',
          latitude: 4.6836,
          longitude: -74.0330,
        },
      },
    },
  });

  const buyer = await prisma.user.create({
    data: {
      email: 'comprador@test.com',
      passwordHash,
      firstName: 'María',
      lastName: 'Compradora',
      role: 'BUYER',
      isVerified: true,
    },
  });

  console.log('✅ Usuarios de prueba creados');

  // ─── PRODUCTO DE EJEMPLO CON HOTSPOTS ───
  const celularesCategory = await prisma.category.findUnique({
    where: { slug: 'celulares' },
  });

  if (celularesCategory) {
    const product = await prisma.product.create({
      data: {
        sellerId: seller.id,
        categoryId: celularesCategory.id,
        title: 'iPhone 14 Pro Max 256GB - Space Black',
        description:
          'iPhone 14 Pro Max en excelente estado, usado durante 8 meses. ' +
          'Incluye caja original, cargador y funda. Batería al 92%. ' +
          'Tiene un pequeño rayón en la parte posterior que no afecta el funcionamiento. ' +
          'Pantalla impecable con protector de vidrio desde el primer día.',
        price: 3500000,
        currency: 'COP',
        condition: 'LIKE_NEW',
        status: 'ACTIVE',
        quantity: 1,
        views: 142,
        // Simular modelo 3D completado
        model3d: {
          create: {
            modelUrl: 'https://cdn.marketplace3d.com/models/iphone14-demo.glb',
            modelKey: 'models/iphone14-demo.glb',
            thumbnailUrl: 'https://cdn.marketplace3d.com/thumbnails/iphone14-demo.webp',
            status: 'COMPLETED',
            processingMethod: 'gaussian_splatting',
            processingTimeMs: 45000,
            imageCount: 24,
            vertexCount: 18500,
            fileSizeBytes: 3200000,
          },
        },
        // Hotspots de ejemplo
        hotspots: {
          create: [
            {
              positionX: 0.0,
              positionY: 0.5,
              positionZ: -0.4,
              normalX: 0,
              normalY: 0,
              normalZ: -1,
              type: 'DEFECT',
              title: 'Rayón en carcasa trasera',
              description:
                'Rayón leve de aproximadamente 2cm en la esquina superior derecha. ' +
                'Solo visible bajo luz directa. No afecta la funcionalidad.',
              order: 0,
            },
            {
              positionX: 0.0,
              positionY: 1.0,
              positionZ: 0.4,
              normalX: 0,
              normalY: 0,
              normalZ: 1,
              type: 'FEATURE',
              title: 'Pantalla impecable',
              description:
                'Pantalla Super Retina XDR sin rayones. ' +
                'Ha tenido protector de vidrio templado desde el primer día.',
              order: 1,
            },
            {
              positionX: 0.3,
              positionY: 1.2,
              positionZ: -0.3,
              normalX: 0,
              normalY: 0,
              normalZ: -1,
              type: 'SPECIFICATION',
              title: 'Cámara 48MP Pro',
              description:
                'Sistema de cámara Pro con sensor principal de 48MP. ' +
                'Todas las lentes funcionan perfectamente.',
              order: 2,
            },
            {
              positionX: 0.0,
              positionY: -0.2,
              positionZ: 0.0,
              type: 'NOTE',
              title: 'Puerto Lightning original',
              description:
                'Puerto de carga en perfecto estado, sin desgaste. ' +
                'Incluye cable USB-C a Lightning original.',
              order: 3,
            },
          ],
        },
      },
    });

    console.log(`✅ Producto de ejemplo creado: ${product.title}`);
  }

  console.log('\n🎉 Seed completado exitosamente!');
  console.log('─────────────────────────────────');
  console.log('Usuarios de prueba (password: Test12345!):');
  console.log(`  Admin:     admin@marketplace3d.com`);
  console.log(`  Vendedor:  vendedor@test.com`);
  console.log(`  Comprador: comprador@test.com`);
}

main()
  .catch((e) => {
    console.error('❌ Error en seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
