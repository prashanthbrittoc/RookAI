/*
Auth input validation (Zod schemas).
The email is trimmed, lowercased, must be a valid email address and at most 254 characters.
Signup passwords must be 8-72 characters. 72 is the limit because bcrypt
only uses the first 72 bytes of a password and ignores the rest.
Login only checks that a password was entered (up to 72 characters), so someone guessing
passwords can't learn the signup rules from the error messages.
*/

import { z } from 'zod';

const email = z.string().trim().toLowerCase().email().max(254);

export const signupSchema = z.object({
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password must be at most 72 characters'),
});

// Login doesn't enforce the length rule, so we don't reveal the password policy to guessers
export const loginSchema = z.object({ email, password: z.string().min(1).max(72) });