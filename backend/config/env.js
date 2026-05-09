const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

function envFileForNodeEnv(nodeEnv) {
    return nodeEnv === 'production' ? '.env.production' : '.env.local';
}

function loadEnv() {
    const rootDir = path.join(__dirname, '..');
    const preferredEnvFile = envFileForNodeEnv(process.env.NODE_ENV);
    const candidates = [
        path.join(rootDir, preferredEnvFile),
        path.join(rootDir, '.env'),
    ];

    for (const envPath of candidates) {
        if (fs.existsSync(envPath)) {
            return dotenv.config({ path: envPath });
        }
    }

    return dotenv.config();
}

module.exports = { loadEnv };
