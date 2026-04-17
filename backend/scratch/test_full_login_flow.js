const http = require('http');
const speakeasy = require('speakeasy');

const manualKey = 'NN4FU3BBKA4VU3SOFAYH2Q23PFGWOOSANA2X26JMJVKFEIJ3GJ5Q';

async function request(options, data) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, body: JSON.parse(body) }));
        });
        req.on('error', reject);
        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

(async () => {
    try {
        console.log('1. Logging in (Password Only)...');
        const loginRes = await request({
            hostname: 'localhost', port: 5000, path: '/api/auth/login', method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { email: 'admin@imagecdn.local', password: 'Admin@123' });

        if (loginRes.statusCode !== 200 || !loginRes.body.requires2FA) {
            throw new Error(`Login response unexpected: ${JSON.stringify(loginRes.body)}`);
        }
        const tempToken = loginRes.body.tempToken;
        console.log('   requires2FA confirmed. Temp Token received.');

        console.log('2. Verifying Negative Case (Invalid OTP)...');
        const negativeRes = await request({
            hostname: 'localhost', port: 5000, path: '/api/auth/2fa/login', method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { tempToken, otpCode: '000000' });

        if (negativeRes.statusCode === 400 && negativeRes.body.message === 'Invalid OTP code') {
            console.log('   Success: Invalid OTP rejected correctly.');
        } else {
            console.warn('   Failure: Invalid OTP was not handled as expected.', negativeRes.body);
        }

        console.log('3. Verifying Positive Case (Valid OTP)...');
        const token = speakeasy.totp({
            secret: manualKey,
            encoding: 'base32'
        });
        console.log('   Generated OTP:', token);

        const posRes = await request({
            hostname: 'localhost', port: 5000, path: '/api/auth/2fa/login', method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { tempToken, otpCode: token });

        console.log('   STATUS:', posRes.statusCode);
        console.log('   RESPONSE:', JSON.stringify(posRes.body));

        if (posRes.statusCode === 200 && posRes.body.token) {
            console.log('   Success: 2FA Login verified.');
        } else {
            console.error('   Failure: 2FA Login failed.');
        }

    } catch (err) {
        console.error('ERROR:', err.message);
    }
})();
