import { describe, it, expect, vi, afterEach } from 'vitest';

// The config switch: AUTH_ENABLED is true ONLY when both build-time env
// vars are present. In the test/build environment neither is set, so the
// module evaluates to false — which is exactly the pre-launch state the
// live site ships in until the Supabase project exists.
describe('authConfig switch', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('AUTH_ENABLED is false with no env vars (current pre-launch state)', async () => {
    const config = await import('./authConfig.js');
    expect(config.AUTH_ENABLED).toBe(false);
  });

  it('GUEST_STORAGE_KEY is the versioned key from the plan + privacy policy', async () => {
    const config = await import('./authConfig.js');
    expect(config.GUEST_STORAGE_KEY).toBe('mortgage-platform/v1');
  });

  it('password minimum is 8 characters', async () => {
    const config = await import('./authConfig.js');
    expect(config.MIN_PASSWORD_LENGTH).toBe(8);
  });

  it('AUTH_ENABLED is false when only one env var is set', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    const config = await import('./authConfig.js');
    expect(config.AUTH_ENABLED).toBe(false);
  });

  it('AUTH_ENABLED is true only when both env vars are set', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const config = await import('./authConfig.js');
    expect(config.AUTH_ENABLED).toBe(true);
    expect(config.SUPABASE_URL).toBe('https://example.supabase.co');
    expect(config.SUPABASE_ANON_KEY).toBe('anon-key');
  });
});
