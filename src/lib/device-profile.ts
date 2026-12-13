const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const DEVICE_STORAGE_KEYS = {
  userCode: "jamaah_device_user_code",
  displayName: "jamaah_display_name",
  profileId: "jamaah_device_profile_id",
} as const;

/**
 * Generates a cryptographically random 6-character alphanumeric friend code
 * prefixed with "JS-" (e.g., "JS-9K4M2P").
 */
export function generateCryptoUserCode(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `JS-${suffix}`;
}

export function getOrCreateDeviceUserCode(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage
      .getItem(DEVICE_STORAGE_KEYS.userCode)
      ?.trim()
      .toUpperCase();
    if (existing && /^JS-[A-Z0-9]{6}$/.test(existing)) {
      return existing;
    }
    const generated = generateCryptoUserCode();
    window.localStorage.setItem(DEVICE_STORAGE_KEYS.userCode, generated);
    return generated;
  } catch {
    return generateCryptoUserCode();
  }
}

export function getSavedDisplayName(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage
      .getItem(DEVICE_STORAGE_KEYS.displayName)
      ?.trim();
    return val ? val : null;
  } catch {
    return null;
  }
}

export function saveDisplayName(name: string): string {
  const trimmed = name.trim();
  if (typeof window !== "undefined" && trimmed) {
    try {
      window.localStorage.setItem(DEVICE_STORAGE_KEYS.displayName, trimmed);
    } catch {
      // ignore
    }
  }
  return trimmed;
}

export function getSavedDeviceProfileId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage
      .getItem(DEVICE_STORAGE_KEYS.profileId)
      ?.trim();
    return val ? val : null;
  } catch {
    return null;
  }
}

export function saveDeviceProfileId(id: string): void {
  if (typeof window === "undefined" || !id.trim()) return;
  try {
    window.localStorage.setItem(DEVICE_STORAGE_KEYS.profileId, id.trim());
  } catch {
    // ignore
  }
}
