const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

class GridFSStorage {
    _handleFile(req, file, cb) {
        if (!mongoose.connection.db) {
            return cb(new Error('MongoDB connection is not established'));
        }

        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
            bucketName: 'assets'
        });

        const ext = path.extname(file.originalname);
        const filename = `${uuidv4()}${ext}`;

        const uploadStream = bucket.openUploadStream(filename, {
            metadata: {
                userId: req.user?.userId,
                originalName: file.originalname,
                mimetype: file.mimetype
            }
        });

        let size = 0;
        file.stream.on('data', (chunk) => {
            size += chunk.length;
        });

        file.stream.pipe(uploadStream)
            .on('error', (error) => cb(error))
            .on('finish', () => {
                cb(null, {
                    filename: filename,
                    size: size,
                    bucketName: 'assets',
                    gridFsId: uploadStream.id
                });
            });
    }

    _removeFile(req, file, cb) {
        if (file.gridFsId && mongoose.connection.db) {
            const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
                bucketName: 'assets'
            });
            bucket.delete(file.gridFsId).then(() => cb(null)).catch(cb);
        } else {
            cb(null);
        }
    }
}

module.exports = new GridFSStorage();
