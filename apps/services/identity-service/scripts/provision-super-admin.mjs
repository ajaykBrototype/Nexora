
import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';

const email = 'admin@nexora.com';
const password = process.env.ADMIN_PASSWORD;

if (!process.env.DATABASE_URL || !password) {
  console.error('DATABASE_URL or ADMIN_PASSWORD is missing.');
  process.exit(1);
}

if (password.length < 12) {
  console.error('Admin password must contain at least 12 characters.');
  process.exit(1);
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

try {
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error(
      'Admin email already exists. No changes were made.',
    );
  }

  const passwordHash = await argon2.hash(password);

  const admin = await prisma.user.create({
    data: {
      firstName: 'Nexora',
      lastName: 'Admin',
      email,
      passwordHash,
      accountType: 'SUPER_ADMIN',
      isActive: true,
      isVerified: true,
    },
    select: {
      id: true,
      email: true,
      accountType: true,
      isActive: true,
      isVerified: true,
    },
  });

  console.log('Super Admin provisioned successfully:');
  console.log(admin);
} catch (error) {
  console.error('Provisioning failed:', error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
