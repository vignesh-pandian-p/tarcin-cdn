const path = require('path');
const { loadEnvConfig } = require('@next/env');

function loadEnv() {
    const projectDir = path.join(__dirname, '..', '..');
    const dev = process.env.NODE_ENV !== 'production';

    loadEnvConfig(projectDir, dev);
}

module.exports = { loadEnv };
