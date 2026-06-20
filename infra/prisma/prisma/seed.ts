import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEV_EMAIL = 'dev@applypilot.local';
const PLACEHOLDER_HASH = 'placeholder-not-a-real-hash';

/** Idempotent: re-running upserts the same development user. */
async function main(): Promise<void> {
  const user = await prisma.user.upsert({
    where: { email: DEV_EMAIL },
    update: {},
    create: { email: DEV_EMAIL, passwordHash: PLACEHOLDER_HASH },
  });
  console.log(`Seeded development user: ${user.email} (${user.id})`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
