import { describe, expect, it } from 'vitest';
import {
  hasLettersAndDigits,
  isValidPhone,
  sanitizePhoneInput,
  sanitizeUpperCodeInput,
} from '../validation';

describe('validation helpers', () => {
  it('sanitizePhoneInput strips letters and invalid symbols', () => {
    expect(sanitizePhoneInput('+91 abc 98765-43210!')).toBe('+91  98765-43210');
    expect(sanitizePhoneInput('phone: (011) 23456789')).toBe(' (011) 23456789');
  });

  it('isValidPhone validates 10-15 digits', () => {
    expect(isValidPhone('+91 98765 43210')).toBe(true);
    expect(isValidPhone('9876543210')).toBe(true);
    expect(isValidPhone('12345')).toBe(false);
    expect(isValidPhone('abcdefghij')).toBe(false);
  });

  it('sanitizeUpperCodeInput forces uppercase and strips invalid chars', () => {
    expect(sanitizeUpperCodeInput('dl-1pc-9901@')).toBe('DL-1PC-9901');
    expect(sanitizeUpperCodeInput('hr/26 2020ab#', true)).toBe('HR/26 2020AB');
  });

  it('hasLettersAndDigits requires both letters and numbers', () => {
    expect(hasLettersAndDigits('DL-1PC-9901')).toBe(true);
    expect(hasLettersAndDigits('HR-26-2020001234')).toBe(true);
    expect(hasLettersAndDigits('12345678')).toBe(false);
    expect(hasLettersAndDigits('ABCDEFGH')).toBe(false);
    expect(hasLettersAndDigits('----')).toBe(false);
  });
});
