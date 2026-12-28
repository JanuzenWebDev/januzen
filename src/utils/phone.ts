/**
 * Shared E.164 phone number normalization and validation utilities.
 * Default country code: India (+91).
 */

export const DEFAULT_COUNTRY_CODE = "+91";

/**
 * Normalizes a phone number string into E.164 format (e.g. "+919876543210").
 * Returns "" if the input is empty or cannot be safely normalized.
 */
export function normalizePhoneE164(
  raw: string | undefined | null,
  defaultCountryCode: string = DEFAULT_COUNTRY_CODE
): string {
  if (!raw || typeof raw !== "string") return "";

  const trimmed = raw.trim();
  if (!trimmed) return "";

  const hasLeadingPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";

  if (hasLeadingPlus) {
    const candidate = `+${digits}`;
    return isValidE164Phone(candidate) ? candidate : "";
  }

  // Handle common Indian formats without '+'
  if (defaultCountryCode === "+91") {
    // Leading 0 followed by 10 digits (e.g. 09876543210)
    if (digits.length === 11 && digits.startsWith("0")) {
      const candidate = `+91${digits.slice(1)}`;
      return isValidE164Phone(candidate) ? candidate : "";
    }
    // 12 digits starting with 91 (e.g. 919876543210)
    if (digits.length === 12 && digits.startsWith("91")) {
      const candidate = `+${digits}`;
      return isValidE164Phone(candidate) ? candidate : "";
    }
    // Standard 10-digit Indian mobile number
    if (digits.length === 10) {
      const candidate = `+91${digits}`;
      return isValidE164Phone(candidate) ? candidate : "";
    }
  }

  const ccDigits = defaultCountryCode.replace(/\D/g, "");
  if (digits.length >= 6 && digits.length <= 12) {
    const candidate = `+${ccDigits}${digits}`;
    return isValidE164Phone(candidate) ? candidate : "";
  }

  const fallback = `+${digits}`;
  return isValidE164Phone(fallback) ? fallback : "";
}

/**
 * Validates strict E.164 format (+ followed by 8–15 digits, first digit non-zero).
 */
export function isValidE164Phone(phone: string | undefined | null): boolean {
  if (!phone || typeof phone !== "string") return false;
  return /^\+[1-9]\d{7,14}$/.test(phone.trim());
}

/**
 * Validates an Indian mobile number specifically (+91 followed by 6-9 and 9 digits).
 */
export function isValidIndianMobile(phone: string): boolean {
  return /^\+91[6-9]\d{9}$/.test(phone.trim());
}

/**
 * Masks an E.164 phone number for safe display (e.g. "+91 ••••••3210").
 */
export function maskPhoneNumber(phone: string | undefined | null): string {
  if (!phone) return "";
  const normalized = normalizePhoneE164(phone) || phone.trim();
  if (normalized.length <= 6) return normalized;
  const tail = normalized.slice(-4);
  const head = normalized.startsWith("+91") ? "+91 " : normalized.slice(0, 3) + " ";
  const dots = "•".repeat(Math.max(4, normalized.length - head.replace(/\s/g, "").length - 4));
  return `${head}${dots}${tail}`;
}
