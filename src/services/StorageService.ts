/* ===========================
   Laali Storage Service
   Encrypted localStorage wrapper using Web Crypto API
   =========================== */

const STORAGE_KEY = 'laali_data';
const SCHEMA_VERSION = 1;

interface StorageEnvelope {
  version: number;
  encrypted: boolean;
  iv?: string;        // Base64 IV for AES-GCM
  salt?: string;      // Base64 salt for PBKDF2
  data: string;       // JSON string (plain) or Base64 ciphertext
}

/**
 * Derive a CryptoKey from a PIN using PBKDF2.
 */
async function deriveKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt data with AES-256-GCM.
 */
async function encrypt(data: string, pin: string): Promise<{ ciphertext: string; iv: string; salt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pin, salt);

  const encoder = new TextEncoder();
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoder.encode(data)
  );

  return {
    ciphertext: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(iv),
    salt: arrayBufferToBase64(salt),
  };
}

/**
 * Decrypt data with AES-256-GCM.
 */
async function decrypt(ciphertext: string, iv: string, salt: string, pin: string): Promise<string> {
  const key = await deriveKey(pin, base64ToUint8Array(salt));

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToUint8Array(iv) as BufferSource },
    key,
    base64ToArrayBuffer(ciphertext)
  );

  return new TextDecoder().decode(decrypted);
}

// ── Base64 Helpers ──

function arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach(b => binary += String.fromCharCode(b));
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function base64ToUint8Array(base64: string): Uint8Array {
  return new Uint8Array(base64ToArrayBuffer(base64));
}

// ── Public API ──

export const StorageService = {
  /**
   * Save data to localStorage, optionally encrypted with a PIN.
   */
  async save(data: unknown, pin?: string): Promise<void> {
    const jsonStr = JSON.stringify(data);

    if (pin) {
      const { ciphertext, iv, salt } = await encrypt(jsonStr, pin);
      const envelope: StorageEnvelope = {
        version: SCHEMA_VERSION,
        encrypted: true,
        iv,
        salt,
        data: ciphertext,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    } else {
      const envelope: StorageEnvelope = {
        version: SCHEMA_VERSION,
        encrypted: false,
        data: jsonStr,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    }
  },

  /**
   * Load data from localStorage.
   */
  async load<T>(pin?: string): Promise<T | null> {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    try {
      const envelope: StorageEnvelope = JSON.parse(raw);

      // Schema migration (future use)
      if (envelope.version !== SCHEMA_VERSION) {
        console.warn(`Storage schema version mismatch: ${envelope.version} → ${SCHEMA_VERSION}`);
        // Add migration logic here when needed
      }

      if (envelope.encrypted) {
        if (!pin || !envelope.iv || !envelope.salt) {
          throw new Error('PIN required to decrypt data');
        }
        const decrypted = await decrypt(envelope.data, envelope.iv, envelope.salt, pin);
        return JSON.parse(decrypted) as T;
      } else {
        return JSON.parse(envelope.data) as T;
      }
    } catch (error) {
      console.error('Failed to load data:', error);
      return null;
    }
  },

  /**
   * Check if stored data is encrypted (PIN-protected).
   */
  isEncrypted(): boolean {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    try {
      const envelope: StorageEnvelope = JSON.parse(raw);
      return envelope.encrypted;
    } catch {
      return false;
    }
  },

  /**
   * Check if any data exists.
   */
  hasData(): boolean {
    return localStorage.getItem(STORAGE_KEY) !== null;
  },

  /**
   * Delete all data.
   */
  deleteAll(): void {
    localStorage.removeItem(STORAGE_KEY);
  },
};
