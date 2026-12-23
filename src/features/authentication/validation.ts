import {z} from 'zod';

export const LOGIN_REQUIRED_MESSAGE =
  'Please enter your username and password.';
export const IDENTIFIER_REQUIRED_MESSAGE =
  'Please enter your username or email address.';
export const OTP_MESSAGE = 'Enter the 6-digit OTP sent to your email.';
export const PASSWORD_LENGTH_MESSAGE = 'Password must be 8–72 characters.';
export const PASSWORDS_MISMATCH_MESSAGE = 'Passwords do not match.';

/** Mirrors the web `sanitizeOtp`: digits only, at most 6. */
export function sanitizeOtp(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/[^0-9]/g, '')
    .slice(0, 6);
}

export const loginSchema = z.object({
  username: z
    .string()
    .refine(value => value.trim().length > 0, {
      message: LOGIN_REQUIRED_MESSAGE,
    }),
  password: z.string().min(1, {message: LOGIN_REQUIRED_MESSAGE}),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const forgotIdentifierSchema = z.object({
  identifier: z
    .string()
    .refine(value => value.trim().length > 0, {
      message: IDENTIFIER_REQUIRED_MESSAGE,
    }),
});

export type ForgotIdentifierFormValues = z.infer<typeof forgotIdentifierSchema>;

export const resetPasswordSchema = z
  .object({
    otp: z.string().regex(/^[0-9]{6}$/, {message: OTP_MESSAGE}),
    newPassword: z
      .string()
      .min(8, {message: PASSWORD_LENGTH_MESSAGE})
      .max(72, {message: PASSWORD_LENGTH_MESSAGE}),
    confirmPassword: z.string(),
  })
  .refine(values => values.newPassword === values.confirmPassword, {
    message: PASSWORDS_MISMATCH_MESSAGE,
    path: ['confirmPassword'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
