const path = require('path');
const { fork } = require('child_process');

const MAX_CONCURRENT_CONVERSIONS = Math.max(1, Number(process.env.MAX_CONCURRENT_CONVERSIONS || 2));
const DEFAULT_TIMEOUT_MS = Number(process.env.CONVERT_TIMEOUT_MS || 30000);

let activeCount = 0;
const queue = [];
const inFlightByKey = new Map();

function acquireSlot() {
    if (activeCount < MAX_CONCURRENT_CONVERSIONS) {
        activeCount++;
        return Promise.resolve();
    }
    return new Promise((resolve) => queue.push(resolve));
}

function releaseSlot() {
    const next = queue.shift();
    if (next) next();
    else activeCount = Math.max(0, activeCount - 1);
}

function runIsolatedConvert(inputBuffer, ext = '.pdf', timeoutMs = DEFAULT_TIMEOUT_MS) {
    return new Promise((resolve, reject) => {
        const workerPath = path.join(__dirname, 'convertSubprocess.js');
        const child = fork(workerPath, [], { silent: true });
        let settled = false;

        const timer = setTimeout(() => {
            if (!settled) {
                settled = true;
                child.kill('SIGKILL');
                reject(new Error(`Document conversion timed out after ${timeoutMs}ms`));
            }
        }, timeoutMs);

        child.on('message', (msg) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            child.kill();
            if (msg?.ok && msg.outputBase64) {
                resolve(Buffer.from(msg.outputBase64, 'base64'));
            } else {
                reject(new Error(msg?.error || 'Document conversion failed'));
            }
        });

        child.on('error', (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(err);
        });

        child.on('exit', (code) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(new Error(`Conversion worker exited unexpectedly (code ${code})`));
        });

        child.send({
            inputBase64: Buffer.from(inputBuffer).toString('base64'),
            ext,
        });
    });
}

/**
 * Convert Office binary to PDF inside an isolated child-process pool with
 * in-flight deduplication per dedupeKey.
 */
async function convertOfficeToPdf(inputBuffer, { dedupeKey, ext = '.pdf', timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
    if (dedupeKey && inFlightByKey.has(dedupeKey)) {
        return inFlightByKey.get(dedupeKey);
    }

    const jobPromise = (async () => {
        await acquireSlot();
        try {
            return await runIsolatedConvert(inputBuffer, ext, timeoutMs);
        } finally {
            releaseSlot();
        }
    })();

    if (dedupeKey) {
        inFlightByKey.set(dedupeKey, jobPromise);
        jobPromise.finally(() => inFlightByKey.delete(dedupeKey)).catch(() => {});
    }

    return jobPromise;
}

module.exports = {
    convertOfficeToPdf,
};
