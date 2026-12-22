import bcrypt from 'bcryptjs';
import { loadEnv } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';

const BCRYPT_SALT_ROUNDS = 12;

/**
 * Secure server-side admin seed script.
 * Reads ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD from environment variables.
 * Never hardcodes credentials.
 */
async function seedAdmin() {
  loadEnv();

  const name = process.env.ADMIN_NAME?.trim() || 'Krikbuzz Admin';
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error(
      'Missing ADMIN_EMAIL or ADMIN_PASSWORD environment variables. Admin seed aborted.'
    );
    process.exitCode = 1;
    return;
  }

  if (password.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters long.');
    process.exitCode = 1;
    return;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const admin = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: 'admin' },
    create: { name, email, passwordHash, role: 'admin' },
    select: { id: true, name: true, email: true, role: true },
  });

  console.log('Admin account seeded:', admin);
}

seedAdmin()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
