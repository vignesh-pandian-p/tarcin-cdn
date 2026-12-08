import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import cdnHeaders from '../src/utils/cdnHeaders.js';

const {
    isScriptableContentType,
    buildScopedEtag,
    applyCdnHeaders,
    getCdnBaseUrl,
} = cdnHeaders;

function createMockRes() {
    const headers = {};
    return {
        headers,
        setHeader(name, value) {
            headers[name.toLowerCase()] = value;
        },
    };
}

describe('cdnHeaders utility', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
        process.env = { ...originalEnv };
    });

    it('detects active SVG/HTML/XML scriptable content types and extensions', () => {
        assert.equal(isScriptableContentType('image/svg+xml', 'icon.svg'), true);
        assert.equal(isScriptableContentType('text/html; charset=utf-8', 'index.html'), true);
        assert.equal(isScriptableContentType('application/octet-stream', 'payload.svg'), true);
        assert.equal(isScriptableContentType('application/pdf', 'doc.pdf'), false);
        assert.equal(isScriptableContentType('image/png', 'photo.png'), false);
    });

    it('applies CSP sandbox on inline SVG/HTML without breaking PDFs or raster images', () => {
        const svgRes = createMockRes();
        applyCdnHeaders(svgRes, { contentType: 'image/svg+xml', filename: 'logo.svg' });
        assert.equal(svgRes.headers['content-security-policy'], 'sandbox');
        assert.equal(svgRes.headers['x-content-type-options'], 'nosniff');
        assert.equal(svgRes.headers['accept-ranges'], 'bytes');

        const pdfRes = createMockRes();
        applyCdnHeaders(pdfRes, { contentType: 'application/pdf', filename: 'sheet.pdf' });
        assert.equal(pdfRes.headers['content-security-policy'], undefined);
    });

    it('disables browser/edge caching on constant mutable URLs and allows caching when ?v= is set', () => {
        const mutableRes = createMockRes();
        applyCdnHeaders(mutableRes, { contentType: 'image/png', filename: 'hero.png', isTransformed: true });
        assert.equal(mutableRes.headers['cache-control'], 'no-store, no-cache, must-revalidate, max-age=0');
        assert.equal(mutableRes.headers['cdn-cache-control'], 'no-store');
        assert.equal(mutableRes.headers['cloudflare-cdn-cache-control'], 'no-store');

        const versionedRes = createMockRes();
        applyCdnHeaders(versionedRes, { contentType: 'image/png', filename: 'hero.png', isTransformed: true, hasExplicitVersion: true });
        assert.equal(versionedRes.headers['cache-control'], 'public, max-age=300, must-revalidate');
        assert.equal(versionedRes.headers['cdn-cache-control'], undefined);
    });

    it('scopes thumbnail ETags separately from full-resolution asset ETags', () => {
        const asset = { _id: '65f001122334455667788990', updatedAt: new Date('2026-01-01T00:00:00Z') };
        const fullEtag = buildScopedEtag({ asset });
        const thumbEtag = buildScopedEtag({ asset, variant: 'thumb' });

        assert.equal(fullEtag, '"65f001122334455667788990-1767225600000"');
        assert.equal(thumbEtag, '"65f001122334455667788990-1767225600000:thumb"');
        assert.notEqual(fullEtag, thumbEtag);
    });

    it('prefers CDN_PUBLIC_ORIGIN over CDN_BASE_URL when configured', () => {
        process.env.CDN_BASE_URL = 'https://cdn2.tarcin.in/cdn';
        assert.equal(getCdnBaseUrl(), 'https://cdn2.tarcin.in/cdn');

        process.env.CDN_PUBLIC_ORIGIN = 'https://assets.tarcin.in/';
        assert.equal(getCdnBaseUrl(), 'https://assets.tarcin.in/cdn');
    });
});
