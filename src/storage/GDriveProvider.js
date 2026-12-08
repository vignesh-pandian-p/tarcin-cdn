const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { google } = require('googleapis');
const { decrypt } = require('../utils/cryptoUtils');
const Folder = require('../models/Folder');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const { StorageProvider, trackStreamStats } = require('./StorageProvider');

function escapeDriveQuery(val = '') {
    return String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

class GDriveProvider extends StorageProvider {
    constructor() {
        super('gdrive');
    }

    getOAuthClient(storageConfig) {
        const g = storageConfig?.gdrive || {};
        const clientId = g.oauthClientId || process.env.GDRIVE_CLIENT_ID || '';
        const clientSecret = g.oauthClientSecretEnc
            ? decrypt(g.oauthClientSecretEnc)
            : (process.env.GDRIVE_CLIENT_SECRET || '');
        const redirectUri = g.oauthRedirectUri || process.env.GDRIVE_REDIRECT_URI || '';

        if (!clientId || !clientSecret || !redirectUri) {
            throw new Error('Google Drive OAuth2 Client ID, Secret, and Redirect URI are not configured');
        }
        return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    }

    getOAuthUrl(storageConfig, state = '') {
        const oauth2 = this.getOAuthClient(storageConfig);
        return oauth2.generateAuthUrl({
            access_type: 'offline',
            prompt: 'consent',
            scope: [
                'https://www.googleapis.com/auth/drive.file',
                'https://www.googleapis.com/auth/userinfo.email',
            ],
            ...(state ? { state } : {}),
        });
    }

    async exchangeOAuthCode(storageConfig, code) {
        const oauth2 = this.getOAuthClient(storageConfig);
        const { tokens } = await oauth2.getToken(code);
        oauth2.setCredentials(tokens);

        let email = '';
        try {
            const oauthInfo = google.oauth2({ version: 'v2', auth: oauth2 });
            const { data } = await oauthInfo.userinfo.get();
            email = data?.email || '';
        } catch {
            // Fallback to Drive about.get
            try {
                const drive = google.drive({ version: 'v3', auth: oauth2 });
                const about = await drive.about.get({ fields: 'user(emailAddress)' });
                email = about.data?.user?.emailAddress || '';
            } catch {
                // Ignore email lookup failure
            }
        }

        return { tokens, email };
    }

    getDriveClient(storageConfig) {
        const g = storageConfig?.gdrive || {};
        const authMode = g.authMode || (process.env.GDRIVE_SERVICE_ACCOUNT_JSON ? 'service_account' : 'none');

        if (authMode === 'service_account') {
            const rawJson = g.serviceAccountJsonEnc
                ? decrypt(g.serviceAccountJsonEnc)
                : (process.env.GDRIVE_SERVICE_ACCOUNT_JSON || '');
            if (!rawJson) {
                throw new Error('Google Drive Service Account JSON is not configured');
            }
            const credentials = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
            const auth = new google.auth.GoogleAuth({
                credentials,
                scopes: ['https://www.googleapis.com/auth/drive'],
            });
            return google.drive({ version: 'v3', auth });
        }

        if (authMode === 'oauth2') {
            const refreshToken = g.oauthRefreshTokenEnc
                ? decrypt(g.oauthRefreshTokenEnc)
                : (process.env.GDRIVE_REFRESH_TOKEN || '');
            if (!refreshToken) {
                throw new Error('Admin Google Drive OAuth2 account is not connected');
            }
            const oauth2 = this.getOAuthClient(storageConfig);
            oauth2.setCredentials({ refresh_token: refreshToken });
            return google.drive({ version: 'v3', auth: oauth2 });
        }

        throw new Error('Google Drive integration has not been configured by an administrator');
    }

    async findOrCreateDriveFolder(drive, name, parentId = null) {
        const safeName = escapeDriveQuery(name);
        const qParts = [
            `name = '${safeName}'`,
            `mimeType = 'application/vnd.google-apps.folder'`,
            'trashed = false',
        ];
        if (parentId) {
            qParts.push(`'${escapeDriveQuery(parentId)}' in parents`);
        }

        const existing = await drive.files.list({
            q: qParts.join(' and '),
            fields: 'files(id, name)',
            pageSize: 1,
            supportsAllDrives: true,
            includeItemsFromAllDrives: true,
        });

        if (existing.data?.files?.length > 0) {
            return existing.data.files[0].id;
        }

        const created = await drive.files.create({
            requestBody: {
                name,
                mimeType: 'application/vnd.google-apps.folder',
                ...(parentId ? { parents: [parentId] } : {}),
            },
            fields: 'id, name',
            supportsAllDrives: true,
        });
        return created.data.id;
    }

    async resolveGlobalRootFolderId(drive, storageConfig) {
        const g = storageConfig?.gdrive || {};
        const configuredRoot = g.rootFolderId || process.env.GDRIVE_ROOT_FOLDER_ID || g.sharedDriveId || process.env.GDRIVE_SHARED_DRIVE_ID || '';
        if (configuredRoot) {
            return configuredRoot;
        }
        const rootId = await this.findOrCreateDriveFolder(drive, 'TarcinCDN', null);
        return rootId;
    }

    async ensureContextRootFolder(drive, ctx = {}, storageConfig = null) {
        const globalRootId = await this.resolveGlobalRootFolderId(drive, storageConfig);

        if (ctx.workspaceId) {
            const ws = await Workspace.findById(ctx.workspaceId);
            if (!ws) return globalRootId;
            if (ws.gdriveRootFolderId) return ws.gdriveRootFolderId;

            const wsContainerId = await this.findOrCreateDriveFolder(drive, 'workspaces', globalRootId);
            const wsFolderName = `${ws.name}-${ws._id.toString()}`;
            const wsDriveId = await this.findOrCreateDriveFolder(drive, wsFolderName, wsContainerId);
            ws.gdriveRootFolderId = wsDriveId;
            await ws.save();
            return wsDriveId;
        }

        if (ctx.userId) {
            const user = await User.findOne({ userId: ctx.userId });
            if (!user) return globalRootId;
            if (user.gdriveRootFolderId) return user.gdriveRootFolderId;

            const usersContainerId = await this.findOrCreateDriveFolder(drive, 'users', globalRootId);
            const userFolderName = `${user.username}-${user.userId}`;
            const userDriveId = await this.findOrCreateDriveFolder(drive, userFolderName, usersContainerId);
            user.gdriveRootFolderId = userDriveId;
            await user.save();
            return userDriveId;
        }

        return globalRootId;
    }

    async ensureFolder(folder, ctx = {}, storageConfig = null) {
        if (!folder) return null;
        if (storageConfig?.gdrive?.folderSyncEnabled === false) return null;

        const drive = this.getDriveClient(storageConfig);
        if (folder.driveFolderId) return folder.driveFolderId;

        let parentDriveId = null;
        if (folder.parentId) {
            const parentFolder = await Folder.findById(folder.parentId);
            if (parentFolder) {
                parentDriveId = parentFolder.driveFolderId || await this.ensureFolder(parentFolder, ctx, storageConfig);
            }
        }
        if (!parentDriveId) {
            parentDriveId = await this.ensureContextRootFolder(drive, {
                userId: folder.userId || ctx.userId,
                workspaceId: folder.workspaceId || ctx.workspaceId,
            }, storageConfig);
        }

        const driveFolderId = await this.findOrCreateDriveFolder(drive, folder.name, parentDriveId);
        if (!folder.driveFolderId && typeof folder.save === 'function') {
            folder.driveFolderId = driveFolderId;
            await folder.save();
        } else {
            await Folder.updateOne({ _id: folder._id }, { $set: { driveFolderId } });
        }
        return driveFolderId;
    }

    async resolveTargetParentDriveId(ctx = {}, storageConfig = null) {
        const drive = this.getDriveClient(storageConfig);
        if (ctx.folderId) {
            const folder = await Folder.findById(ctx.folderId);
            if (folder) {
                const syncedId = await this.ensureFolder(folder, ctx, storageConfig);
                if (syncedId) return syncedId;
            }
        }
        return this.ensureContextRootFolder(drive, ctx, storageConfig);
    }

    async putStream(ctx, stream, meta = {}, storageConfig = null) {
        const drive = this.getDriveClient(storageConfig);
        const ext = path.extname(meta.originalName || '');
        const filename = meta.filename || `${uuidv4()}${ext}`;
        const parentDriveId = await this.resolveTargetParentDriveId(ctx, storageConfig);

        const tracker = trackStreamStats(stream);
        const created = await drive.files.create({
            requestBody: {
                name: meta.originalName || filename,
                parents: parentDriveId ? [parentDriveId] : undefined,
                appProperties: {
                    tarcinFilename: filename,
                    tarcinUserId: String(ctx.userId || ''),
                },
            },
            media: {
                mimeType: meta.mimeType || 'application/octet-stream',
                body: stream,
            },
            fields: 'id, name, size, md5Checksum, webViewLink, parents',
            supportsAllDrives: true,
        });

        const stats = tracker.getStats();
        return {
            storageProvider: 'gdrive',
            filename,
            storageKey: created.data.id,
            size: stats.size || Number(created.data.size) || 0,
            checksum: stats.checksum,
            providerMeta: {
                driveFileId: created.data.id,
                driveFolderId: parentDriveId || null,
                md5Checksum: created.data.md5Checksum || null,
                webViewLink: created.data.webViewLink || null,
            },
        };
    }

    async replaceStream(asset, stream, meta = {}, storageConfig = null) {
        if (meta.keepOldObject) {
            // Upload as a distinct Drive file so the prior Drive file ID stays intact for Version History
            return this.putStream(
                {
                    userId: asset.userId,
                    workspaceId: asset.workspaceId,
                    folderId: asset.folderId,
                },
                stream,
                {
                    filename: asset.filename,
                    originalName: meta.originalName || asset.originalName,
                    mimeType: meta.mimeType || asset.mimeType,
                },
                storageConfig
            );
        }

        const drive = this.getDriveClient(storageConfig);
        const tracker = trackStreamStats(stream);
        const updated = await drive.files.update({
            fileId: asset.storageKey,
            requestBody: {
                name: meta.originalName || asset.originalName,
            },
            media: {
                mimeType: meta.mimeType || asset.mimeType || 'application/octet-stream',
                body: stream,
            },
            fields: 'id, name, size, md5Checksum, webViewLink',
            supportsAllDrives: true,
        });

        const stats = tracker.getStats();
        return {
            storageProvider: 'gdrive',
            filename: asset.filename,
            storageKey: updated.data.id || asset.storageKey,
            size: stats.size || Number(updated.data.size) || 0,
            checksum: stats.checksum,
            providerMeta: {
                driveFileId: updated.data.id || asset.storageKey,
                md5Checksum: updated.data.md5Checksum || null,
                webViewLink: updated.data.webViewLink || null,
            },
        };
    }

    async getObjectInfo(asset, storageConfig = null) {
        if (!asset?.storageKey) return null;
        const drive = this.getDriveClient(storageConfig);
        try {
            const res = await drive.files.get({
                fileId: asset.storageKey,
                fields: 'id, name, size, mimeType, trashed',
                supportsAllDrives: true,
            });
            if (!res.data || res.data.trashed) return null;
            return {
                id: res.data.id,
                size: Number(res.data.size) || asset.size || 0,
                mimeType: res.data.mimeType || asset.mimeType || null,
                key: res.data.id,
            };
        } catch (err) {
            if (err?.code === 404 || err?.status === 404) return null;
            throw err;
        }
    }

    async getReadStream(asset, range = null, storageConfig = null) {
        const drive = this.getDriveClient(storageConfig);
        const requestOptions = { responseType: 'stream' };
        if (range && Number.isFinite(range.start) && Number.isFinite(range.end)) {
            requestOptions.headers = { Range: `bytes=${range.start}-${range.end}` };
        }
        const res = await drive.files.get(
            {
                fileId: asset.storageKey,
                alt: 'media',
                supportsAllDrives: true,
            },
            requestOptions
        );
        return res.data;
    }

    async copyObject(asset, newFilename, storageConfig = null, targetCtx = {}) {
        const drive = this.getDriveClient(storageConfig);
        const parentDriveId = await this.resolveTargetParentDriveId({
            userId: targetCtx.userId || asset.userId,
            workspaceId: targetCtx.workspaceId !== undefined ? targetCtx.workspaceId : asset.workspaceId,
            folderId: targetCtx.folderId !== undefined ? targetCtx.folderId : asset.folderId,
        }, storageConfig);

        const copied = await drive.files.copy({
            fileId: asset.storageKey,
            requestBody: {
                name: targetCtx.originalName || asset.originalName,
                ...(parentDriveId ? { parents: [parentDriveId] } : {}),
                appProperties: {
                    tarcinFilename: newFilename,
                    tarcinUserId: String(targetCtx.userId || asset.userId || ''),
                },
            },
            fields: 'id, size, md5Checksum, webViewLink',
            supportsAllDrives: true,
        });

        return {
            storageProvider: 'gdrive',
            storageKey: copied.data.id,
            filename: newFilename,
            providerMeta: {
                driveFileId: copied.data.id,
                driveFolderId: parentDriveId || null,
                webViewLink: copied.data.webViewLink || null,
            },
        };
    }

    async deleteObject(asset, storageConfig = null) {
        if (!asset?.storageKey) return;
        try {
            const drive = this.getDriveClient(storageConfig);
            await drive.files.delete({
                fileId: asset.storageKey,
                supportsAllDrives: true,
            });
        } catch (err) {
            console.warn(`[GDrive] Could not delete file "${asset.storageKey}":`, err.message);
        }
    }

    async renameFolder(folder, newName, storageConfig = null) {
        if (!folder?.driveFolderId) return null;
        const drive = this.getDriveClient(storageConfig);
        await drive.files.update({
            fileId: folder.driveFolderId,
            requestBody: { name: newName },
            supportsAllDrives: true,
        });
        return folder.driveFolderId;
    }

    async moveFolder(folder, targetParentFolder, storageConfig = null) {
        if (!folder?.driveFolderId) return null;
        const drive = this.getDriveClient(storageConfig);
        const meta = await drive.files.get({
            fileId: folder.driveFolderId,
            fields: 'parents',
            supportsAllDrives: true,
        });
        const oldParents = (meta.data.parents || []).join(',');
        const newParentId = targetParentFolder
            ? (targetParentFolder.driveFolderId || await this.ensureFolder(targetParentFolder, {}, storageConfig))
            : await this.ensureContextRootFolder(drive, {
                userId: folder.userId,
                workspaceId: folder.workspaceId,
            }, storageConfig);

        await drive.files.update({
            fileId: folder.driveFolderId,
            addParents: newParentId,
            ...(oldParents ? { removeParents: oldParents } : {}),
            supportsAllDrives: true,
        });
        return folder.driveFolderId;
    }

    async trashFolder(folder, trashed = true, storageConfig = null) {
        if (!folder?.driveFolderId) return null;
        const drive = this.getDriveClient(storageConfig);
        await drive.files.update({
            fileId: folder.driveFolderId,
            requestBody: { trashed },
            supportsAllDrives: true,
        });
        return folder.driveFolderId;
    }

    async restoreFolder(folder, storageConfig = null) {
        return this.trashFolder(folder, false, storageConfig);
    }

    async testConnection(storageConfig = null) {
        const drive = this.getDriveClient(storageConfig);
        const about = await drive.about.get({
            fields: 'user(displayName, emailAddress), storageQuota(limit, usage)',
        });
        const g = storageConfig?.gdrive || {};
        const targetFolderId = g.rootFolderId || process.env.GDRIVE_ROOT_FOLDER_ID || g.sharedDriveId || '';
        let rootFolderName = null;

        if (targetFolderId) {
            const folderRes = await drive.files.get({
                fileId: targetFolderId,
                fields: 'id, name, mimeType',
                supportsAllDrives: true,
            });
            rootFolderName = folderRes.data?.name || targetFolderId;
        }

        return {
            ok: true,
            provider: 'gdrive',
            accountEmail: about.data?.user?.emailAddress || g.connectedEmail || '',
            displayName: about.data?.user?.displayName || '',
            storageQuota: about.data?.storageQuota || null,
            rootFolderId: targetFolderId || null,
            rootFolderName,
        };
    }
}

module.exports = new GDriveProvider();
