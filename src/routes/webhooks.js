const express = require('express');
const crypto = require('crypto');
const authMiddleware = require('../middleware/auth');
const Webhook = require('../models/Webhook');
const Workspace = require('../models/Workspace');
const { encrypt } = require('../utils/cryptoUtils');
const { validateWebhookUrl, deliverWebhookOnce } = require('../utils/webhookDispatcher');

const router = express.Router();
const roleHierarchy = { Owner: 4, Admin: 3, Member: 2, Viewer: 1 };

async function checkWebhookScopeAccess(userId, workspaceId, requiredRole = 'Admin') {
    if (!workspaceId || workspaceId === 'null' || workspaceId === 'undefined') return null;
    const ws = await Workspace.findById(workspaceId);
    if (!ws) {
        const err = new Error('Workspace not found');
        err.status = 404;
        throw err;
    }
    const member = ws.members?.find(m => m.userId === userId);
    if (!member || roleHierarchy[member.role] < roleHierarchy[requiredRole]) {
        const err = new Error(`Requires workspace ${requiredRole} permissions`);
        err.status = 403;
        throw err;
    }
    return ws._id;
}

// GET /api/webhooks
router.get('/', authMiddleware, async (req, res) => {
    try {
        const wsId = await checkWebhookScopeAccess(req.user.userId, req.query.workspaceId, 'Viewer');
        const filter = wsId ? { workspaceId: wsId } : { userId: req.user.userId, workspaceId: null };
        const hooks = await Webhook.find(filter).sort({ createdAt: -1 });
        res.json({ webhooks: hooks.map(h => h.toSafeObject()) });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message || 'Server error' });
    }
});

// POST /api/webhooks
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name, url, events, workspaceId } = req.body || {};
        const wsId = await checkWebhookScopeAccess(req.user.userId, workspaceId, 'Admin');
        const validatedUrl = validateWebhookUrl(url);

        const cleanName = String(name || 'Webhook').trim().slice(0, 80);
        const rawSecret = `whsec_${crypto.randomBytes(24).toString('hex')}`;
        const secretPrefix = `${rawSecret.slice(0, 12)}...`;

        const allowedEvents = ['asset.uploaded', 'asset.replaced', 'asset.deleted', 'asset.view_milestone'];
        const cleanEvents = Array.isArray(events) && events.length > 0
            ? events.filter(e => allowedEvents.includes(e))
            : ['asset.uploaded', 'asset.replaced'];

        if (cleanEvents.length === 0) {
            return res.status(400).json({ message: 'Select at least one valid event type' });
        }

        const hook = await Webhook.create({
            userId: req.user.userId,
            workspaceId: wsId,
            name: cleanName,
            url: validatedUrl,
            secretEnc: encrypt(rawSecret),
            secretPrefix,
            events: cleanEvents,
        });

        res.status(201).json({
            webhook: hook.toSafeObject(),
            signingSecret: rawSecret, // Shown once at creation
        });
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message || 'Failed to create webhook' });
    }
});

// POST /api/webhooks/:id/test
router.post('/:id/test', authMiddleware, async (req, res) => {
    try {
        const hook = await Webhook.findById(req.params.id);
        if (!hook) return res.status(404).json({ message: 'Webhook not found' });
        if (hook.workspaceId) {
            await checkWebhookScopeAccess(req.user.userId, hook.workspaceId, 'Admin');
        } else if (hook.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const result = await deliverWebhookOnce(hook, 'webhook.test', {
            message: 'Test webhook delivery from TarcinCDN',
            webhookId: hook._id,
        });
        res.json(result);
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message || 'Test delivery failed' });
    }
});

// DELETE /api/webhooks/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const hook = await Webhook.findById(req.params.id);
        if (!hook) return res.status(404).json({ message: 'Webhook not found' });
        if (hook.workspaceId) {
            await checkWebhookScopeAccess(req.user.userId, hook.workspaceId, 'Admin');
        } else if (hook.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        await Webhook.deleteOne({ _id: hook._id });
        res.json({ message: 'Webhook deleted' });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message || 'Failed to delete webhook' });
    }
});

module.exports = router;
