import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

// El runner de pruebas de Node 18 no expone siempre globalThis.crypto;
// en la app el azar lo aportan expo-crypto (salt/nonce) y el motor web.
if (typeof (globalThis as unknown as { crypto?: unknown }).crypto === 'undefined') {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}
import {
  BackupCryptoError,
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  decryptContainer,
  encryptContainer,
  hexToBytes,
  readContainerMeta,
  sha256Hex,
  utf8Decode,
  utf8Encode,
  MIN_PASSWORD_LENGTH,
} from '../backup/crypto';

const meta = {
  createdAt: '2026-12-18T23:30:00.000Z',
  appVersion: '1.0.0',
  schemaVersion: 3,
  contentVersion: '2026.12',
  kind: 'export' as const,
};

const fast = { iterations: 10_000, salt: new Uint8Array(16).fill(7), nonce: new Uint8Array(24).fill(9) };

describe('Contenedor .nursibak (XChaCha20-Poly1305)', () => {
  test('cifra y descifra el mismo contenido (ida y vuelta)', () => {
    const payload = utf8Encode(JSON.stringify({ hola: 'NURSI', notas: ['valoración', 'éxito'] }));
    const container = encryptContainer(payload, 'ClaveSegura#2026', meta, fast);
    const opened = decryptContainer(container, 'ClaveSegura#2026');
    assert.equal(utf8Decode(opened.payload), utf8Decode(payload));
    assert.equal(opened.meta.schemaVersion, 3);
    assert.equal(opened.meta.cipher, 'xchacha20-poly1305');
    assert.equal(opened.meta.kdf, 'pbkdf2-sha256');
  });

  test('el archivo lleva la firma NURSIBAK y versión 1', () => {
    const container = encryptContainer(utf8Encode('datos'), 'ClaveSegura#2026', meta, fast);
    assert.equal(utf8Decode(container.slice(0, 8)), 'NURSIBAK');
    assert.equal(container[8], 1);
  });

  test('metadatos legibles sin contraseña; contenido no aparece en claro', () => {
    const secret = 'NOTA-PRIVADA-12345';
    const container = encryptContainer(utf8Encode(secret), 'ClaveSegura#2026', meta, fast);
    assert.equal(bytesToHex(container).includes(bytesToHex(utf8Encode(secret))), false);
    assert.equal(readContainerMeta(container).appVersion, '1.0.0');
  });

  test('contraseña incorrecta falla sin entregar datos', () => {
    const container = encryptContainer(utf8Encode('datos privados'), 'ClaveSegura#2026', meta, fast);
    assert.throws(() => decryptContainer(container, 'OtraClave#2026'), BackupCryptoError);
  });

  test('manipular el texto cifrado invalida la autenticación', () => {
    const container = encryptContainer(utf8Encode('datos privados'), 'ClaveSegura#2026', meta, fast);
    const tampered = container.slice();
    tampered[tampered.length - 5] = (tampered[tampered.length - 5] ?? 0) ^ 0xff;
    assert.throws(() => decryptContainer(tampered, 'ClaveSegura#2026'), /alterado|incorrecta/);
  });

  test('manipular el encabezado (AAD) invalida la apertura', () => {
    const container = encryptContainer(utf8Encode('datos'), 'ClaveSegura#2026', meta, fast);
    const headerLen = ((container[49] ?? 0) << 8) | (container[50] ?? 0);
    const headerStart = 51;
    const headerBytes = container.slice(headerStart, headerStart + headerLen);
    const needle = utf8Encode('"1.0.0"');
    let pos = -1;
    for (let i = 0; i <= headerBytes.length - needle.length; i += 1) {
      if (needle.every((b, j) => headerBytes[i + j] === b)) { pos = i; break; }
    }
    assert.ok(pos >= 0);
    const tampered = container.slice();
    tampered[headerStart + pos + 1] = '9'.charCodeAt(0);
    assert.throws(() => decryptContainer(tampered, 'ClaveSegura#2026'), BackupCryptoError);
  });

  test('archivo truncado o con firma ajena se rechaza', () => {
    assert.throws(() => decryptContainer(new Uint8Array(10), 'ClaveSegura#2026'), BackupCryptoError);
    const fake = new Uint8Array(100);
    fake.set(utf8Encode('OTRAFIRMA'), 0);
    assert.throws(() => decryptContainer(fake, 'ClaveSegura#2026'), /firma/);
  });

  test('contraseña corta se rechaza al cifrar', () => {
    assert.throws(() => encryptContainer(utf8Encode('x'), 'corta', meta, fast), new RegExp(`al menos ${MIN_PASSWORD_LENGTH}`));
  });

  test('dos cifrados del mismo contenido con salts distintos difieren', () => {
    const payload = utf8Encode('mismo contenido');
    const a = encryptContainer(payload, 'ClaveSegura#2026', meta, { iterations: 10_000 });
    const b = encryptContainer(payload, 'ClaveSegura#2026', meta, { iterations: 10_000 });
    assert.notEqual(bytesToHex(a), bytesToHex(b));
  });

  test('usa 210 000 iteraciones por omisión', () => {
    const container = encryptContainer(utf8Encode('x'), 'ClaveSegura#2026', meta);
    assert.equal(readContainerMeta(container).iterations, 210_000);
  });
});

describe('Utilidades de codificación', () => {
  test('base64 ida y vuelta con longitudes 0, 1, 2 y 3', () => {
    for (const length of [0, 1, 2, 3, 4, 5, 31, 256]) {
      const bytes = new Uint8Array(length);
      for (let i = 0; i < length; i += 1) bytes[i] = (i * 37 + 11) % 256;
      const round = base64ToBytes(bytesToBase64(bytes));
      assert.deepEqual(Array.from(round), Array.from(bytes));
    }
  });

  test('hex ida y vuelta y sha256 conocido', () => {
    assert.equal(bytesToHex(hexToBytes('00ff10ab')), '00ff10ab');
    assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  test('UTF-8 con acentos y emoji', () => {
    const text = 'Valoración clínica · presión arterial · 💧';
    assert.equal(utf8Decode(utf8Encode(text)), text);
  });
});
