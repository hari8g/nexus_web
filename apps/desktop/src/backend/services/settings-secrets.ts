import { safeStorage } from 'electron';
import { providerNames, type ProviderName, type SettingsOfProvider } from '@nexus/shared-types';

const ENCRYPTED_PREFIX = 'enc:';

function encryptValue(value: string): string {
  if (!value || !safeStorage.isEncryptionAvailable()) return value;
  return ENCRYPTED_PREFIX + safeStorage.encryptString(value).toString('base64');
}

function decryptValue(value: string): string {
  if (!value.startsWith(ENCRYPTED_PREFIX)) return value;
  if (!safeStorage.isEncryptionAvailable()) return '';
  try {
    const buf = Buffer.from(value.slice(ENCRYPTED_PREFIX.length), 'base64');
    return safeStorage.decryptString(buf);
  } catch {
    return '';
  }
}

export function decryptSettingsOfProvider(
  settings: SettingsOfProvider,
): SettingsOfProvider {
  const decrypted = structuredClone(settings) as Record<string, Record<string, unknown>>;
  for (const providerName of providerNames) {
    const provider = decrypted[providerName];
    if (provider && typeof provider.apiKey === 'string') {
      provider.apiKey = decryptValue(provider.apiKey);
    }
  }
  return decrypted as SettingsOfProvider;
}

export function encryptSettingsOfProviderForDisk(
  settings: SettingsOfProvider,
): SettingsOfProvider {
  if (!safeStorage.isEncryptionAvailable()) return settings;
  const encrypted = structuredClone(settings) as Record<string, Record<string, unknown>>;
  for (const providerName of providerNames) {
    const provider = encrypted[providerName];
    if (provider && typeof provider.apiKey === 'string' && provider.apiKey.length > 0) {
      provider.apiKey = encryptValue(provider.apiKey);
    }
  }
  return encrypted as SettingsOfProvider;
}

export function migratePlaintextApiKeysOnDisk(
  settings: SettingsOfProvider,
): SettingsOfProvider {
  if (!safeStorage.isEncryptionAvailable()) return settings;
  let changed = false;
  const next = structuredClone(settings) as Record<string, Record<string, unknown>>;
  for (const providerName of providerNames) {
    const apiKey = next[providerName]?.apiKey;
    if (typeof apiKey === 'string' && apiKey.length > 0 && !apiKey.startsWith(ENCRYPTED_PREFIX)) {
      next[providerName] = {
        ...next[providerName],
        apiKey: encryptValue(apiKey),
      };
      changed = true;
    }
  }
  return changed ? (next as SettingsOfProvider) : settings;
}
