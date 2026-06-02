const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

function loadEnv() {
    if (process.env.MONGO_URI) {
        return;
    }

    const projectDir = path.join(__dirname, '..', '..');
    const isProduction = process.env.NODE_ENV === 'production';
    const envFiles = isProduction
        ? ['.env.production.local', '.env.production', '.env']
        : ['.env.local', '.env.development.local', '.env.development', '.env'];

    for (const envFile of envFiles) {
        const envPath = path.join(projectDir, envFile);

        if (!fs.existsSync(envPath)) {
            continue;
        }

        dotenv.config({ path: envPath, override: false });
    }
}

module.exports = { loadEnv };
