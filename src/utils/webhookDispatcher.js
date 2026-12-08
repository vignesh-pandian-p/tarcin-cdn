const crypto = require('crypto');
const net = require('net');
const Webhook = require('../models/Webhook');
const { decrypt } = require('./cryptoUtils');

function isPrivateOrLocalHost(hostname = '') {
    const h = hostname.toLowerCase();
    if (h === 'localhost' || h.endsWith('.local') || h === '::1') return true;
    const ipVersion = net.isIP(h);
    if (ipVersion === 4) {
        const parts = h.split('.').map(Number);
        if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
        if (parts[0] === 169 && parts[1] === 254) return true;
        if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
        if (parts[0] === 192 && parts[1] === 168) return true;
    }
    return false;
}

function validateWebhookUrl(rawUrl) {
    let parsed;
    try {
        parsed = new URL(String(rawUrl || ''));
    } catch {
        throw new Error('Invalid webhook URL');
    }
    if (!['https:', 'http:'].includes(parsed.protocol)) {
        throw new Error('Webhook URL must use https:// or http://');
    }
    if (process.env.ALLOW_LOCAL_WEBHOOKS !== 'true' && isPrivateOrLocalHost(parsed.hostname)) {
        throw new Error('Webhook URL cannot target localhost or private network addresses');
    }
    return parsed.toString();
}

function signPayload(secret, timestamp, bodyString) {
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(`${timestamp}.${bodyString}`);
    return `sha256=${hmac.digest('hex')}`;
}

async function deliverWebhookOnce(webhookDoc, eventName, payload) {
    const secret = decrypt(webhookDoc.secretEnc);
    if (!secret) throw new Error('Missing webhook signing secret');

    const timestamp = Math.floor(Date.now() / 1000);
    const bodyString = JSON.stringify({
        event: eventName,
        timestamp: new Date(timestamp * 1000).toISOString(),
        data: payload,
    });
    const signature = signPayload(secret, timestamp, bodyString);

    const delays = [0, 500, 1500];
    let lastErr = null;
    let lastStatus = null;

    for (let attempt = 0; attempt < delays.length; attempt++) {
        if (delays[attempt] > 0) {
            await new Promise(r => setTimeout(r, delays[attempt]));
        }
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            const res = await fetch(webhookDoc.url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'TarcinCDN-Webhooks/2.0',
                    'X-Tarcin-Event': eventName,
                    'X-Tarcin-Timestamp': String(timestamp),
                    'X-Tarcin-Signature': signature,
                },
                body: bodyString,
                signal: controller.signal,
            });
            clearTimeout(timer);
            lastStatus = res.status;
            if (res.ok) {
                await Webhook.updateOne(
                    { _id: webhookDoc._id },
                    { $set: { lastDeliveryAt: new Date(), lastStatus: res.status, lastError: null } }
                ).catch(() => {});
                return { ok: true, status: res.status };
            }
            lastErr = new Error(`HTTP ${res.status}`);
        } catch (err) {
            lastErr = err;
        }
    }

    await Webhook.updateOne(
        { _id: webhookDoc._id },
        { $set: { lastDeliveryAt: new Date(), lastStatus, lastError: lastErr?.message || 'Delivery failed' } }
    ).catch(() => {});
    return { ok: false, status: lastStatus, error: lastErr?.message };
}

/**
 * Fire matching active webhooks in the background without blocking API responses.
 */
function dispatchWebhookEvent({ event, userId, workspaceId = null, data }) {
    if (!event) return;
    setImmediate(async () => {
        try {
            const filter = {
                active: true,
                events: event,
            };
            if (workspaceId) {
                filter.workspaceId = workspaceId;
            } else if (userId) {
                filter.userId = userId;
                filter.workspaceId = null;
            } else {
                return;
            }

            const hooks = await Webhook.find(filter);
            await Promise.allSettled(hooks.map(hook => deliverWebhookOnce(hook, event, data)));
        } catch (err) {
            console.warn(`[webhooks] dispatch "${event}" error:`, err.message);
        }
    });
}

module.exports = {
    validateWebhookUrl,
    signPayload,
    deliverWebhookOnce,
    dispatchWebhookEvent,
};
