/** Strips disallowed characters from phone inputs while preserving +, spaces, hyphens, and parentheses. */
export function sanitizePhoneInput(raw: string): string {
  return raw.replace(/[^0-9+\-\s()]/g, '');
}

/** Validates that a phone string contains 10 to 15 numeric digits. */
export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

/** Forces uppercase and removes characters outside A-Z, 0-9, spaces, hyphens (and optional slashes). */
export function sanitizeUpperCodeInput(raw: string, allowSlash = false): string {
  const upper = raw.toUpperCase();
  return allowSlash ? upper.replace(/[^A-Z0-9 /-]/g, '') : upper.replace(/[^A-Z0-9 -]/g, '');
}

/** Returns true only when the value contains at least one uppercase letter AND at least one digit. */
export function hasLettersAndDigits(value: string): boolean {
  const clean = value.trim().toUpperCase();
  return /[A-Z]/.test(clean) && /[0-9]/.test(clean);
}
