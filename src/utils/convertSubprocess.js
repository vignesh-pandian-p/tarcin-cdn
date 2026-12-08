const path = require('path');
const libre = require('libreoffice-convert');
const { promisify } = require('util');

const libreConvert = promisify(libre.convert);

const libreOfficeBin = process.env.LIBREOFFICE_PATH
    ? path.dirname(process.env.LIBREOFFICE_PATH)
    : 'C:\\Program Files\\LibreOffice\\program';

if (process.env.PATH && !process.env.PATH.includes(libreOfficeBin)) {
    process.env.PATH = libreOfficeBin + path.delimiter + process.env.PATH;
}

process.on('message', async (msg) => {
    try {
        const inputBuf = Buffer.from(msg.inputBase64, 'base64');
        const outputBuf = await libreConvert(inputBuf, msg.ext || '.pdf', undefined);
        process.send({ ok: true, outputBase64: Buffer.from(outputBuf).toString('base64') });
    } catch (err) {
        process.send({ ok: false, error: err?.message || 'Conversion failed' });
    }
});
