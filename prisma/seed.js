const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { PrismaClient } = require('@prisma/client');

require('../src/scripts/loadEnv').loadEnv();

const prisma = new PrismaClient();

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@imagecdn.local').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123';
const FRESH_SEED = process.env.PRISMA_SEED_FRESH === 'true';

async function clearDatabase() {
    console.log('Clearing MongoDB collections for a fresh Prisma seed...');

    await prisma.notification.deleteMany();
    await prisma.log.deleteMany();
    await prisma.asset.deleteMany();
    await prisma.folder.deleteMany();
    await prisma.workspace.deleteMany();
    await prisma.user.deleteMany();
}

async function ensureAdmin() {
    const existingAdmin = await prisma.user.findFirst({
        where: {
            OR: [
                { role: 'admin' },
                { email: ADMIN_EMAIL },
                { username: ADMIN_USERNAME },
            ],
        },
    });

    if (existingAdmin) {
        console.log(`Admin already exists: ${existingAdmin.email}`);
        return existingAdmin;
    }

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    const userId = uuidv4();

    const admin = await prisma.user.create({
        data: {
            username: ADMIN_USERNAME,
            email: ADMIN_EMAIL,
            password: passwordHash,
            userId,
            role: 'admin',
            twoFactorEnabled: true,
            twoFactorSetupCompleted: false,
            usedBytes: 0,
            quotaBytes: 500 * 1024 * 1024,
            failedLoginAttempts: 0,
            apiTokens: [],
        },
    });

    const uploadDir = path.join(process.cwd(), 'uploads', userId);
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    console.log('Admin account created.');
    console.log(`Username: ${ADMIN_USERNAME}`);
    console.log(`Email: ${ADMIN_EMAIL}`);
    console.log(`Password: ${ADMIN_PASSWORD}`);

    return admin;
}

async function main() {
    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI is required before running Prisma generate/push/seed.');
    }

    if (FRESH_SEED) {
        await clearDatabase();
    }

    await ensureAdmin();
}

main()
    .catch((error) => {
        console.error('Prisma seed failed:', error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
