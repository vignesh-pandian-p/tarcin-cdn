const speakeasy = require('speakeasy');
const secret = 'IE3HCIKOENVWQ5KBLYVE6RZPKFXES2KBINWCGNSHMIUVO33VOQWA';

const token = speakeasy.totp({
  secret: secret,
  encoding: 'base32'
});

console.log('OTP Token:', token);
