import {
  IDENTIFIER_REQUIRED_MESSAGE,
  LOGIN_REQUIRED_MESSAGE,
  OTP_MESSAGE,
  PASSWORDS_MISMATCH_MESSAGE,
  PASSWORD_LENGTH_MESSAGE,
  forgotIdentifierSchema,
  loginSchema,
  resetPasswordSchema,
  sanitizeOtp,
} from '@/features/authentication/validation';

describe('authentication validation', () => {
  it('sanitises OTP input to at most six digits', () => {
    expect(sanitizeOtp('12a3-4567')).toBe('123456');
    expect(sanitizeOtp('1234567')).toBe('123456');
    expect(sanitizeOtp('abc')).toBe('');
    expect(sanitizeOtp(null)).toBe('');
  });

  it('requires a username and password to sign in', () => {
    const empty = loginSchema.safeParse({username: '', password: ''});
    expect(empty.success).toBe(false);
    if (!empty.success) {
      expect(empty.error.issues.map(issue => issue.message)).toEqual([
        LOGIN_REQUIRED_MESSAGE,
        LOGIN_REQUIRED_MESSAGE,
      ]);
    }
    expect(loginSchema.safeParse({username: '   ', password: 'x'}).success).toBe(
      false,
    );
    expect(loginSchema.safeParse({username: 'teacher1', password: 'x'}).success).toBe(
      true,
    );
  });

  it('requires a non-blank reset identifier', () => {
    const empty = forgotIdentifierSchema.safeParse({identifier: '  '});
    expect(empty.success).toBe(false);
    if (!empty.success) {
      expect(empty.error.issues[0].message).toBe(IDENTIFIER_REQUIRED_MESSAGE);
    }
    expect(
      forgotIdentifierSchema.safeParse({identifier: 'teacher1'}).success,
    ).toBe(true);
  });

  it('validates OTP, password length and confirmation', () => {
    const valid = {
      otp: '123456',
      newPassword: 'secret123',
      confirmPassword: 'secret123',
    };
    expect(resetPasswordSchema.safeParse(valid).success).toBe(true);

    const badOtp = resetPasswordSchema.safeParse({...valid, otp: '12345'});
    expect(badOtp.success).toBe(false);
    if (!badOtp.success) {
      expect(badOtp.error.issues[0].message).toBe(OTP_MESSAGE);
    }

    const shortPassword = resetPasswordSchema.safeParse({
      ...valid,
      newPassword: 'short',
      confirmPassword: 'short',
    });
    expect(shortPassword.success).toBe(false);
    if (!shortPassword.success) {
      expect(shortPassword.error.issues[0].message).toBe(PASSWORD_LENGTH_MESSAGE);
    }

    const longPassword = 'a'.repeat(73);
    const tooLong = resetPasswordSchema.safeParse({
      ...valid,
      newPassword: longPassword,
      confirmPassword: longPassword,
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0].message).toBe(PASSWORD_LENGTH_MESSAGE);
    }

    const mismatch = resetPasswordSchema.safeParse({
      ...valid,
      confirmPassword: 'secret124',
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0].message).toBe(PASSWORDS_MISMATCH_MESSAGE);
      expect(mismatch.error.issues[0].path).toEqual(['confirmPassword']);
    }
  });
});
