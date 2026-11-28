/*
LLM error handling.
BadOutputError is thrown when Claude replies but the answer is unusable
(e.g. not valid JSON, or it failed the checks). It keeps the tokens used,
because failed attempts still cost money and need to be counted.
classifyError sorts any error into a type and says whether retrying makes sense:
network errors, rate limits (429) and server errors (5xx, including "overloaded") are retried;
bad API keys (401/403), bad requests (other 4xx), bad output and unknown errors are not.
*/

import Anthropic from '@anthropic-ai/sdk';

export class BadOutputError extends Error {
  constructor(message, usage) {
    super(message);
    this.name = 'BadOutputError';
    this.usage = usage; // tokens spent on the failed attempts still cost money
  }
}

export function classifyError(e) {
  if (e instanceof BadOutputError) return { kind: 'bad-output', retryable: false };
  if (e instanceof Anthropic.APIConnectionError) return { kind: 'network', retryable: true };
  const s = e?.status;
  if (s === 401 || s === 403) return { kind: 'auth', retryable: false };
  if (s === 429) return { kind: 'rate-limit', retryable: true };
  if (s >= 500) return { kind: 'server', retryable: true };
  if (s >= 400) return { kind: 'bad-request', retryable: false };
  return { kind: 'unknown', retryable: false };
}