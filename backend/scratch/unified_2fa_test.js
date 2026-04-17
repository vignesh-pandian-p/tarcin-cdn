const http = require('http');
const speakeasy = require('speakeasy');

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
        console.log('1. Logging in...');
        const loginRes = await request({
            hostname: 'localhost', port: 5000, path: '/api/auth/login', method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { email: 'admin@imagecdn.local', password: 'Admin@123' });

        if (loginRes.statusCode !== 200) throw new Error('Login failed');
        const tempToken = loginRes.body.tempToken;
        console.log('   Temp Token received.');

        console.log('2. Initiating 2FA Setup...');
        const setupRes = await request({
            hostname: 'localhost', port: 5000, path: '/api/auth/2fa/setup', method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { tempToken });

        if (setupRes.statusCode !== 200) throw new Error('Setup init failed');
        const manualKey = setupRes.body.manualKey;
        console.log('   Manual Key:', manualKey);

        console.log('3. Generating OTP...');
        const token = speakeasy.totp({
            secret: manualKey,
            encoding: 'base32'
        });
        console.log('   OTP Token:', token);

        console.log('4. Verifying Setup...');
        const verifyRes = await request({
            hostname: 'localhost', port: 5000, path: '/api/auth/2fa/verify-setup', method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { tempToken, otpCode: token });

        console.log('   STATUS:', verifyRes.statusCode);
        console.log('   RESPONSE:', JSON.stringify(verifyRes.body));

    } catch (err) {
        console.error('ERROR:', err.message);
    }
})();
