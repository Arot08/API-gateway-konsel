import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV standar AES-GCM
const ENCRYPTED_PREFIX = 'enc:v1:';

/**
 * Menurunkan kunci AES-256 (32 byte) secara deterministik dari secret key di environment.
 */
function deriveAesKey(keyMaterial: string): Buffer {
  const trimmed = keyMaterial.trim();
  // Jika sudah berupa 64 karakter hex (32 byte murni), gunakan langsung
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  return crypto
    .createHash('sha256')
    .update(`ksl-client-secret-aes256:${trimmed}`)
    .digest();
}

/**
 * Mengecek apakah string sudah terenkripsi dengan format enc:v1:...
 */
export function isEncryptedSecret(value?: string | null): boolean {
  return typeof value === 'string' && value.startsWith(ENCRYPTED_PREFIX);
}

/**
 * Mengenkripsi Client Secret dengan AES-256-GCM.
 * Format: enc:v1:<iv_base64url>:<authTag_base64url>:<ciphertext_base64url>
 */
export function encryptClientSecret(
  plaintext: string,
  keyMaterial: string,
): string {
  if (!keyMaterial || !keyMaterial.trim()) {
    throw new Error(
      'Kunci enkripsi CLIENT_SECRET_ENCRYPTION_KEY tidak boleh kosong.',
    );
  }

  const key = deriveAesKey(keyMaterial);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

/**
 * Mendekripsi Client Secret dari format enc:v1:... menggunakan AES-256-GCM.
 */
export function decryptClientSecret(
  storedValue: string,
  keyMaterial: string,
): string {
  if (!isEncryptedSecret(storedValue)) {
    throw new Error('Format ciphertext Client Secret tidak valid.');
  }

  const payload = storedValue.slice(ENCRYPTED_PREFIX.length);
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Struktur ciphertext Client Secret rusak.');
  }

  const [ivB64, authTagB64, ciphertextB64] = parts;
  const key = deriveAesKey(keyMaterial);
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(authTagB64, 'base64url');
  const ciphertext = Buffer.from(ciphertextB64, 'base64url');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
