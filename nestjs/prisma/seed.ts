import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const products: Prisma.ProductCreateInput[] = [
  { name: 'Wireless Mouse', price: '19.90', stock: 120, category: 'peripherals' },
  { name: 'Mechanical Keyboard', price: '74.50', stock: 60, category: 'peripherals' },
  { name: '27" Monitor', price: '249.00', stock: 35, category: 'displays' },
  { name: 'USB-C Hub', price: '32.00', stock: 80, category: 'accessories' },
  { name: 'Laptop Stand', price: '28.40', stock: 45, category: 'accessories' },
  { name: 'Webcam 1080p', price: '54.00', stock: 25, category: 'peripherals' },
  { name: 'Noise-cancelling Headset', price: '129.00', stock: 40, category: 'audio' },
];

async function main() {
  const password = await bcrypt.hash('password123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: { email: 'admin@example.com', password },
  });

  const existing = await prisma.product.count();
  if (existing === 0) {
    await prisma.product.createMany({ data: products });
  }

  console.log('Seed completed: admin@example.com / password123');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
