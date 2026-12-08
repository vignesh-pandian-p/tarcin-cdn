const crypto = require('crypto');

class StorageProvider {
    constructor(name) {
        this.name = name;
    }

    async putStream() {
        throw new Error(`${this.name}.putStream() not implemented`);
    }

    async replaceStream() {
        throw new Error(`${this.name}.replaceStream() not implemented`);
    }

    async getObjectInfo() {
        throw new Error(`${this.name}.getObjectInfo() not implemented`);
    }

    async getReadStream() {
        throw new Error(`${this.name}.getReadStream() not implemented`);
    }

    async copyObject() {
        throw new Error(`${this.name}.copyObject() not implemented`);
    }

    async deleteObject() {
        throw new Error(`${this.name}.deleteObject() not implemented`);
    }

    async deleteUserObjects() {
        // Optional bulk cleanup per provider
    }

    async ensureFolder() {
        return null;
    }

    async renameFolder() {
        return null;
    }

    async moveFolder() {
        return null;
    }

    async trashFolder() {
        return null;
    }

    async restoreFolder() {
        return null;
    }

    async testConnection() {
        return { ok: true, provider: this.name };
    }
}

/**
 * Measure byte count and SHA-256 digest while reading from a Node stream
 * into a Buffer or forwarding chunks.
 */
function trackStreamStats(stream) {
    const hash = crypto.createHash('sha256');
    let size = 0;
    stream.on('data', (chunk) => {
        size += chunk.length;
        hash.update(chunk);
    });
    return {
        getStats: () => ({
            size,
            checksum: hash.digest('hex'),
        }),
    };
}

module.exports = {
    StorageProvider,
    trackStreamStats,
};
