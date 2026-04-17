const http = require('http');

const tempToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIwMmQ0NTA3Yy1kZTUwLTQ1N2EtOGU0ZS1jOGJkNjBhNDc5YTkiLCJpc1BlbmRpbmcyRkEiOnRydWUsInNldHVwUmVxdWlyZWQiOnRydWUsImlhdCI6MTc3NjM1MjE5NSwiZXhwIjoxNzc2MzUyNDk1fQ.pnLlO3JRvCti0A6vCnusLna3i6Gl2WlxXPzGTTEGJ3k';
const otpCode = '311839';

const postData = JSON.stringify({ tempToken, otpCode });

const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/auth/2fa/verify-setup',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
    }
};

const req = http.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
        console.log('STATUS:', res.statusCode);
        console.log('RESPONSE:', data);
    });
});

req.write(postData);
req.end();
