/**
 * scripts/resetDb.js
 *
 * Wipes all Users, Images and Folders from MongoDB,
 * deletes all uploaded files from disk, then creates
 * a fresh admin account from .env (or CLI args).
 *
 * Usage:
 *   node scripts/resetDb.js
 *   node scripts/resetDb.js --email admin@cdn.local --password MyPass123 --username admin
 */

require('../config/env').loadEnv()
const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const fs = require('fs')
const path = require('path')
const { v4: uuidv4 } = require('uuid')

// ── Parse optional CLI overrides ─────────────────────────────────────────────
const args = process.argv.slice(2)
function getArg(name) {
    const idx = args.indexOf(`--${name}`)
    return idx !== -1 ? args[idx + 1] : null
}

const ADMIN_USERNAME = getArg('username') || process.env.ADMIN_USERNAME || 'admin'
const ADMIN_EMAIL = getArg('email') || process.env.ADMIN_EMAIL || 'admin@imagecdn.local'
const ADMIN_PASSWORD = getArg('password') || process.env.ADMIN_PASSWORD || 'Admin@123'

// ── Models ────────────────────────────────────────────────────────────────────
const User = require('../models/User')
let Asset, Folder
try { Asset = require('../models/Asset') } catch (_) { }
try { Folder = require('../models/Folder') } catch (_) { }

// ── Uploads directory  ────────────────────────────────────────────────────────
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads')

async function resetDb() {
    console.log('\n🔄  Connecting to MongoDB...')
    await mongoose.connect(process.env.MONGO_URI)
    console.log('✅  Connected\n')

    // 1. Wipe collections
    console.log('🗑️   Dropping Users collection...')
    await User.deleteMany({})

    if (Asset) {
        console.log('🗑️   Dropping Assets collection...')
        await Asset.deleteMany({})
    }

    if (Folder) {
        console.log('🗑️   Dropping Folders collection...')
        await Folder.deleteMany({})
    }

    // 2. Delete uploaded files from disk
    if (fs.existsSync(UPLOADS_DIR)) {
        console.log(`🗑️   Clearing uploads directory: ${UPLOADS_DIR}`)
        const entries = fs.readdirSync(UPLOADS_DIR)
        for (const entry of entries) {
            const fullPath = path.join(UPLOADS_DIR, entry)
            try {
                fs.rmSync(fullPath, { recursive: true, force: true })
            } catch (err) {
                console.warn(`   ⚠️  Could not delete ${fullPath}: ${err.message}`)
            }
        }
        console.log(`   ✅  Uploads cleared (${entries.length} item(s) removed)`)
    } else {
        console.log('   ℹ️  No uploads directory found — skipping disk cleanup')
    }

    // 3. Create fresh admin
    console.log('\n👤  Creating admin account...')
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12)
    const admin = await User.create({
        userId: uuidv4(),
        username: ADMIN_USERNAME,
        email: ADMIN_EMAIL,
        password: passwordHash,
        role: 'admin',
    })

    console.log('\n🎉  Database reset complete!')
    console.log('─────────────────────────────────────────')
    console.log(`   Username : ${admin.username}`)
    console.log(`   Email    : ${admin.email}`)
    console.log(`   Password : ${ADMIN_PASSWORD}`)
    console.log(`   Role     : ${admin.role}`)
    console.log('─────────────────────────────────────────\n')

    await mongoose.disconnect()
    process.exit(0)
}

resetDb().catch(err => {
    console.error('\n❌  Reset failed:', err.message)
    mongoose.disconnect()
    process.exit(1)
})
