import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { bytesToHex } from '@/backup/crypto';

/**
 * Clave de cifrado de la base de datos local.
 *
 * - Se genera con un CSPRNG (expo-crypto) la primera vez: 32 bytes aleatorios.
 * - Se guarda en SecureStore (Android Keystore / iOS Keychain), nunca en el
 *   código ni en la base de datos.
 * - No se usa PIN ni contraseña adicional: la protección es la del dispositivo.
 *   En iOS se limita a este dispositivo (WHEN_UNLOCKED_THIS_DEVICE_ONLY) para
 *   que no viaje en respaldos de iCloud.
 */
const KEY_ALIAS = 'nursi.db.key.v1';
const KEYCHAIN_SERVICE = 'mx.nursi.dbkey';

function isHexKey(value: string | null): value is string {
  return !!value && /^[0-9a-f]{64}$/.test(value);
}

export async function getDatabaseKey(): Promise<string> {
  const stored = await SecureStore.getItemAsync(KEY_ALIAS, { keychainService: KEYCHAIN_SERVICE });
  if (isHexKey(stored)) return stored;
  if (stored) {
    // Un valor corrupto no debe impedir la apertura: se reemplaza por una clave nueva.
    await SecureStore.deleteItemAsync(KEY_ALIAS, { keychainService: KEYCHAIN_SERVICE });
  }
  const bytes = await Crypto.getRandomBytesAsync(32);
  const key = bytesToHex(bytes);
  await SecureStore.setItemAsync(KEY_ALIAS, key, {
    keychainService: KEYCHAIN_SERVICE,
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
}

export async function hasDatabaseKey(): Promise<boolean> {
  const stored = await SecureStore.getItemAsync(KEY_ALIAS, { keychainService: KEYCHAIN_SERVICE });
  return isHexKey(stored);
}
