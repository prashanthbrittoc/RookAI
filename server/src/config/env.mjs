/*
Environment variable check.
Loads variables from the .env file, and requireEnv stops the app straight away
with a clear error if any required variable (e.g. MONGODB_URI, ANTHROPIC_API_KEY) is missing,
so you aren't left with confusing failures later.
*/

import 'dotenv/config';

export function requireEnv(...names) {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}. See .env.example`);
  }
}