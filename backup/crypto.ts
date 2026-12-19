import { xchacha20poly1305 } from '@noble/ciphers/chacha';
import { pbkdf2 } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha256';

/**
 * Contenedor de respaldo exportable de NURSI (.nursibak)
 *
 * Layout binario:
 *   [0..7]   MAGIC "NURSIBAK"
 *   [8]      versión del contenedor (1)
 *   [9..24]  salt (16 bytes) para PBKDF2-SHA256
 *   [25..48] nonce (24 bytes) para XChaCha20-Poly1305
 *   [49..50] longitud del encabezado JSON (uint16 big-endian)
 *   [...]    encabezado JSON en UTF-8 (se autentica como AAD)
 *   [...]    texto cifrado + etiqueta Poly1305 (16 bytes)
 *
 * Propiedades:
 *  - Confidencialidad y autenticación (AEAD).
 *  - La clave se deriva de la contraseña del usuario; nunca se guarda.
 *  - Cualquier modificación del encabezado o del cifrado invalida la apertura.
 */

export const CONTAINER_MAGIC = 'NURSIBAK';
export const CONTAINER_VERSION = 1 as const;
export const SALT_BYTES = 16;
export const NONCE_BYTES = 24;
export const KEY_BYTES = 32;
export const DEFAULT_ITERATIONS = 210_000;
export const MIN_PASSWORD_LENGTH = 8;

export type BackupContainerMeta = {
  createdAt: string;
  appVersion: string;
  schemaVersion: number;
  contentVersion: string;
  kdf: 'pbkdf2-sha256';
  iterations: number;
  cipher: 'xchacha20-poly1305';
  kind: 'export' | 'snapshot';
};

export class BackupCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupCryptoError';
  }
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length % 2 !== 0) throw new BackupCryptoError('Cadena hexadecimal inválida.');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    const byte = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) throw new BackupCryptoError('Cadena hexadecimal inválida.');
    out[i] = byte;
  }
  return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 propio: no depende de btoa/atob ni de Buffer (funciona igual en Hermes y Node). */
export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = ((bytes[i] ?? 0) << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64.charAt((n >> 18) & 63) + B64.charAt((n >> 12) & 63) + B64.charAt((n >> 6) & 63) + B64.charAt(n & 63);
  }
  const remaining = bytes.length - i;
  if (remaining === 1) {
    const n = (bytes[i] ?? 0) << 16;
    out += B64.charAt((n >> 18) & 63) + B64.charAt((n >> 12) & 63) + '==';
  } else if (remaining === 2) {
    const n = ((bytes[i] ?? 0) << 16) | ((bytes[i + 1] ?? 0) << 8);
    out += B64.charAt((n >> 18) & 63) + B64.charAt((n >> 12) & 63) + B64.charAt((n >> 6) & 63) + '=';
  }
  return out;
}

export function base64ToBytes(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/=]/g, '');
  if (clean.length % 4 !== 0) throw new BackupCryptoError('Base64 inválido.');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const out = new Uint8Array((clean.length / 4) * 3 - padding);
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean.charAt(i));
    const b = B64.indexOf(clean.charAt(i + 1));
    const c = clean.charAt(i + 2) === '=' ? 0 : B64.indexOf(clean.charAt(i + 2));
    const d = clean.charAt(i + 3) === '=' ? 0 : B64.indexOf(clean.charAt(i + 3));
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new BackupCryptoError('Base64 inválido.');
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

export function utf8Encode(text: string): Uint8Array {
  const encoded = unescape(encodeURIComponent(text));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) out[i] = encoded.charCodeAt(i);
  return out;
}

export function utf8Decode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0);
  return decodeURIComponent(escape(binary));
}

export function sha256Hex(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? utf8Encode(data) : data;
  return bytesToHex(sha256(bytes));
}

export function deriveKey(password: string, salt: Uint8Array, iterations: number): Uint8Array {
  if (!password) throw new BackupCryptoError('La contraseña no puede estar vacía.');
  if (salt.length < SALT_BYTES) throw new BackupCryptoError('Salt demasiado corto.');
  return pbkdf2(sha256, utf8Encode(password), salt, { c: iterations, dkLen: KEY_BYTES });
}

function defaultRandom(length: number): Uint8Array {
  const webCrypto = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (webCrypto?.getRandomValues) {
    const out = new Uint8Array(length);
    webCrypto.getRandomValues(out);
    return out;
  }
  throw new BackupCryptoError('No hay generador aleatorio disponible; proporciona salt y nonce generados con expo-crypto.');
}

export function randomBytes32(): Uint8Array {
  return defaultRandom(KEY_BYTES);
}

function writeUint16(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >> 8) & 0xff;
  target[offset + 1] = value & 0xff;
}

function readUint16(source: Uint8Array, offset: number): number {
  return ((source[offset] ?? 0) << 8) | (source[offset + 1] ?? 0);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export type EncryptOptions = {
  salt?: Uint8Array;
  nonce?: Uint8Array;
  iterations?: number;
};

export function encryptContainer(
  payload: Uint8Array,
  password: string,
  meta: Omit<BackupContainerMeta, 'kdf' | 'iterations' | 'cipher'>,
  options: EncryptOptions = {},
): Uint8Array {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new BackupCryptoError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  const iterations = options.iterations ?? DEFAULT_ITERATIONS;
  const salt = options.salt ?? defaultRandom(SALT_BYTES);
  const nonce = options.nonce ?? defaultRandom(NONCE_BYTES);
  if (salt.length !== SALT_BYTES) throw new BackupCryptoError('Salt inválido.');
  if (nonce.length !== NONCE_BYTES) throw new BackupCryptoError('Nonce inválido.');
  const header: BackupContainerMeta = {
    ...meta,
    kdf: 'pbkdf2-sha256',
    iterations,
    cipher: 'xchacha20-poly1305',
  };
  const headerBytes = utf8Encode(JSON.stringify(header));
  if (headerBytes.length > 65_535) throw new BackupCryptoError('Encabezado demasiado grande.');
  const key = deriveKey(password, salt, iterations);
  const aead = xchacha20poly1305(key, nonce, headerBytes);
  const ciphertext = aead.encrypt(payload);
  const prefix = new Uint8Array(9);
  for (let i = 0; i < CONTAINER_MAGIC.length; i += 1) prefix[i] = CONTAINER_MAGIC.charCodeAt(i);
  prefix[8] = CONTAINER_VERSION;
  const lengthBytes = new Uint8Array(2);
  writeUint16(lengthBytes, 0, headerBytes.length);
  return concat([prefix, salt, nonce, lengthBytes, headerBytes, ciphertext]);
}

export type DecryptedContainer = { meta: BackupContainerMeta; payload: Uint8Array };

export function readContainerMeta(bytes: Uint8Array): BackupContainerMeta {
  const { header } = parseContainer(bytes);
  return header;
}

function parseContainer(bytes: Uint8Array): {
  header: BackupContainerMeta;
  headerBytes: Uint8Array;
  salt: Uint8Array;
  nonce: Uint8Array;
  ciphertext: Uint8Array;
} {
  const minimum = 9 + SALT_BYTES + NONCE_BYTES + 2 + 16;
  if (bytes.length < minimum) throw new BackupCryptoError('El archivo no es un respaldo NURSI válido o está incompleto.');
  for (let i = 0; i < CONTAINER_MAGIC.length; i += 1) {
    if (bytes[i] !== CONTAINER_MAGIC.charCodeAt(i)) throw new BackupCryptoError('El archivo no tiene la firma de un respaldo NURSI.');
  }
  if (bytes[8] !== CONTAINER_VERSION) throw new BackupCryptoError('Versión de respaldo no soportada por esta app.');
  const salt = bytes.slice(9, 9 + SALT_BYTES);
  const nonce = bytes.slice(9 + SALT_BYTES, 9 + SALT_BYTES + NONCE_BYTES);
  const headerLen = readUint16(bytes, 9 + SALT_BYTES + NONCE_BYTES);
  const headerStart = 9 + SALT_BYTES + NONCE_BYTES + 2;
  const headerEnd = headerStart + headerLen;
  if (headerEnd > bytes.length) throw new BackupCryptoError('Encabezado del respaldo truncado.');
  const headerBytes = bytes.slice(headerStart, headerEnd);
  let header: BackupContainerMeta;
  try {
    header = JSON.parse(utf8Decode(headerBytes)) as BackupContainerMeta;
  } catch {
    throw new BackupCryptoError('Encabezado del respaldo ilegible.');
  }
  if (header.kdf !== 'pbkdf2-sha256' || header.cipher !== 'xchacha20-poly1305') {
    throw new BackupCryptoError('Algoritmos de respaldo no soportados.');
  }
  if (!Number.isFinite(header.iterations) || header.iterations < 10_000 || header.iterations > 2_000_000) {
    throw new BackupCryptoError('Parámetros de derivación inválidos.');
  }
  return { header, headerBytes, salt, nonce, ciphertext: bytes.slice(headerEnd) };
}

export function decryptContainer(bytes: Uint8Array, password: string): DecryptedContainer {
  const { header, headerBytes, salt, nonce, ciphertext } = parseContainer(bytes);
  const key = deriveKey(password, salt, header.iterations);
  let payload: Uint8Array;
  try {
    payload = xchacha20poly1305(key, nonce, headerBytes).decrypt(ciphertext);
  } catch {
    throw new BackupCryptoError('Contraseña incorrecta o respaldo alterado. No se modificó ningún dato.');
  }
  return { meta: header, payload };
}
