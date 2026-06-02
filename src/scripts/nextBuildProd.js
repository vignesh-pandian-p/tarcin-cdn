const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const dotenv = require('dotenv');

const projectDir = path.join(__dirname, '..', '..');
const envProductionPath = path.join(projectDir, '.env.production');
const envLocalPath = path.join(projectDir, '.env.local');
const envLocalBackupPath = path.join(projectDir, '.env.local.build-backup');
const nextBin = require.resolve('next/dist/bin/next');

function loadProductionEnv() {
    dotenv.config({
        path: envProductionPath,
        override: true,
    });
}

function hideEnvLocalIfPresent() {
    if (!fs.existsSync(envLocalPath)) {
        return false;
    }

    if (fs.existsSync(envLocalBackupPath)) {
        throw new Error(`Backup file already exists: ${envLocalBackupPath}`);
    }

    fs.renameSync(envLocalPath, envLocalBackupPath);
    return true;
}

function restoreEnvLocalIfNeeded(wasHidden) {
    if (!wasHidden) {
        return;
    }

    if (fs.existsSync(envLocalBackupPath)) {
        fs.renameSync(envLocalBackupPath, envLocalPath);
    }
}

async function main() {
    let envLocalHidden = false;

    try {
        process.env.NODE_ENV = 'production';
        loadProductionEnv();
        envLocalHidden = hideEnvLocalIfPresent();

        const child = spawn(process.execPath, [nextBin, 'build'], {
            cwd: projectDir,
            env: process.env,
            stdio: 'inherit',
        });

        const exitCode = await new Promise((resolve, reject) => {
            child.on('error', reject);
            child.on('close', resolve);
        });

        process.exitCode = exitCode ?? 1;
    } finally {
        restoreEnvLocalIfNeeded(envLocalHidden);
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
