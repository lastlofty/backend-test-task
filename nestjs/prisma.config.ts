import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma 7 keeps the connection URL out of schema.prisma. The CLI
// (migrate / introspect) reads it from here; the application connects through a
// driver adapter in PrismaService. The URL is only required for commands that
// touch the database, so it is read leniently here.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
