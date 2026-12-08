const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { v4: uuidv4 } = require('uuid');
const sharp = require('sharp');

const execFileAsync = promisify(execFile);

let ffmpegAvailability = null;

async function isFfmpegAvailable() {
    if (ffmpegAvailability !== null) return ffmpegAvailability;
    try {
        await execFileAsync(process.env.FFMPEG_PATH || 'ffmpeg', ['-version'], { timeout: 3000 });
        ffmpegAvailability = true;
    } catch {
        ffmpegAvailability = false;
    }
    return ffmpegAvailability;
}

/**
 * Extract a lightweight 360px WebP poster frame from a video buffer.
 * Gracefully returns null if ffmpeg is unavailable or extraction fails.
 */
async function extractVideoPosterWebp(videoBuffer, extHint = '.mp4') {
    if (!Buffer.isBuffer(videoBuffer) || videoBuffer.length === 0) return null;
    if (!(await isFfmpegAvailable())) return null;

    const tmpId = uuidv4();
    const inPath = path.join(os.tmpdir(), `tarcin-vid-${tmpId}${extHint || '.mp4'}`);
    const framePath = path.join(os.tmpdir(), `tarcin-frame-${tmpId}.png`);

    try {
        await fs.promises.writeFile(inPath, videoBuffer);
        await execFileAsync(
            process.env.FFMPEG_PATH || 'ffmpeg',
            [
                '-y',
                '-ss', '00:00:00.500',
                '-i', inPath,
                '-frames:v', '1',
                '-vf', 'scale=360:-2',
                framePath,
            ],
            { timeout: 10000 }
        );

        const pngBuf = await fs.promises.readFile(framePath);
        return await sharp(pngBuf)
            .resize({ width: 360, withoutEnlargement: true })
            .webp({ quality: 78 })
            .toBuffer();
    } catch {
        return null;
    } finally {
        await fs.promises.unlink(inPath).catch(() => {});
        await fs.promises.unlink(framePath).catch(() => {});
    }
}

module.exports = {
    isFfmpegAvailable,
    extractVideoPosterWebp,
};
