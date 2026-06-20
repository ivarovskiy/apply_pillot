import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Replaces the deprecated package.json#prisma config. With a config file present
// Prisma no longer auto-loads .env, so we load it explicitly above.
export default defineConfig({
  schema: 'prisma/schema.prisma',
});
