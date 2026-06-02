const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

require('../src/scripts/loadEnv').loadEnv();

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@imagecdn.local').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123';
const FRESH_SEED = process.env.PRISMA_SEED_FRESH === 'true';
const COLLECTIONS_TO_CLEAR = ['notifications', 'logs', 'assets', 'folders', 'workspaces', 'users'];

async function clearDatabase(db) {
    console.log('Clearing MongoDB collections for a fresh Prisma seed...');
    const collections = await db.listCollections({}, { nameOnly: true }).toArray();
    const existingCollections = new Set(collections.map((collection) => collection.name));

    for (const collectionName of COLLECTIONS_TO_CLEAR) {
        if (!existingCollections.has(collectionName)) {
            console.log(`Skipping missing collection: ${collectionName}`);
            continue;
        }

        await db.collection(collectionName).deleteMany({});
        console.log(`Cleared collection: ${collectionName}`);
    }
}

async function ensureAdmin(db) {
    const users = db.collection('users');
    const existingAdmin = await users.findOne({
        $or: [
            { role: 'admin' },
            { email: ADMIN_EMAIL },
            { username: ADMIN_USERNAME },
        ],
    });

    if (existingAdmin) {
        console.log(`Admin already exists: ${existingAdmin.email}`);
        return existingAdmin;
    }

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    const userId = uuidv4();

    const now = new Date();
    const admin = {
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
        createdAt: now,
        updatedAt: now,
    };

    await users.insertOne(admin);

    const createdAdmin = await users.findOne({
        email: ADMIN_EMAIL,
    });

    const uploadDir = path.join(process.cwd(), 'uploads', userId);
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    console.log('Admin account created.');
    console.log(`Username: ${ADMIN_USERNAME}`);
    console.log(`Email: ${ADMIN_EMAIL}`);
    console.log(`Password: ${ADMIN_PASSWORD}`);

    return createdAdmin;
}

async function main() {
    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI is required before running Prisma generate/push/seed.');
    }

    const connection = await mongoose.createConnection(process.env.MONGO_URI).asPromise();

    try {
        const db = connection.db;

        if (FRESH_SEED) {
            await clearDatabase(db);
        }

        await ensureAdmin(db);
    } finally {
        await connection.close();
    }
}

main()
    .catch((error) => {
        console.error('Prisma seed failed:', error);
        process.exitCode = 1;
    });
