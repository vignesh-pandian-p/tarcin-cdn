import crypto from 'crypto';
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY = crypto.scryptSync(process.env.CRYPTO_SECRET || 'tarcin-cdn-fallback-secret', 'salt', 32);

/**
 * Encrypts sensitive 2FA secret
 * @param {string} text 
 * @returns {string} Encrypted text in format iv:authTag:encryptedData
 */
export function encrypt(text)  {
    if (!text) return null;
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag().toString('hex');
    
    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Decrypts encrypted 2FA secret
 * @param {string} encryptedText 
 * @returns {string} Decrypted text
 */
export function decrypt(encryptedText)  {
    if (!encryptedText) return null;
    try {
        const [ivHex, authTagHex, encryptedDataHex] = encryptedText.split(':');
        
        const iv = Buffer.from(ivHex, 'hex');
        const authTag = Buffer.from(authTagHex, 'hex');
        const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
        
        decipher.setAuthTag(authTag);
        
        let decrypted = decipher.update(encryptedDataHex, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        
        return decrypted;
    } catch (err) {
        console.error('Decryption failed:', err);
        return null;
    }
}

export default { /* your functions here */ };
