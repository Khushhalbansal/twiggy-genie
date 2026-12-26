import { describe, expect, it } from 'vitest';
import { isRateLimitOrQuotaError } from '@/lib/agent/model';

describe('model failover error detection', () => {
  it('flags Groq 413 TPM / request-too-large errors for failover', () => {
    expect(
      isRateLimitOrQuotaError(
        "Request too large for model `openai/gpt-oss-120b` in organization `org_123` on tokens per minute (TPM): Limit 8000, Requested 9421",
      ),
    ).toBe(true);
    expect(isRateLimitOrQuotaError('HTTP 413 payload too large')).toBe(true);
  });

  it('flags quota, billing, credit, and rate-limit errors for failover', () => {
    expect(isRateLimitOrQuotaError('429 Too Many Requests')).toBe(true);
    expect(isRateLimitOrQuotaError('402 Payment Required: insufficient credits')).toBe(true);
    expect(isRateLimitOrQuotaError('503 Service Unavailable: high demand')).toBe(true);
    expect(isRateLimitOrQuotaError('RESOURCE_EXHAUSTED: quota exceeded')).toBe(true);
  });

  it('does not flag unrelated user input validation errors', () => {
    expect(isRateLimitOrQuotaError('Invalid allergen code: kryptonite')).toBe(false);
  });
});
