const { loadConfig } = require('../../lib/config');

describe('loadConfig', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('defaults to local mode', () => {
    delete process.env.CAMOFOX_MODE;
    const cfg = loadConfig();
    expect(cfg.mode).toBe('local');
  });

  test('respects CAMOFOX_MODE=remote', () => {
    process.env.CAMOFOX_MODE = 'remote';
    const cfg = loadConfig();
    expect(cfg.mode).toBe('remote');
  });

  test('normalizes mode to lowercase', () => {
    process.env.CAMOFOX_MODE = 'REMOTE';
    const cfg = loadConfig();
    expect(cfg.mode).toBe('remote');
  });

  test('defaults host to empty string', () => {
    delete process.env.CAMOFOX_HOST;
    const cfg = loadConfig();
    expect(cfg.host).toBe('');
  });

  test('respects CAMOFOX_HOST', () => {
    process.env.CAMOFOX_HOST = '100.64.0.1';
    const cfg = loadConfig();
    expect(cfg.host).toBe('100.64.0.1');
  });

  test('includes CAMOFOX_MODE in serverEnv', () => {
    process.env.CAMOFOX_MODE = 'remote';
    const cfg = loadConfig();
    expect(cfg.serverEnv.CAMOFOX_MODE).toBe('remote');
  });

  test('includes CAMOFOX_HOST in serverEnv', () => {
    process.env.CAMOFOX_HOST = '0.0.0.0';
    const cfg = loadConfig();
    expect(cfg.serverEnv.CAMOFOX_HOST).toBe('0.0.0.0');
  });

  test('defaults port to 9377', () => {
    delete process.env.CAMOFOX_PORT;
    delete process.env.PORT;
    const cfg = loadConfig();
    expect(cfg.port).toBe(9377);
  });

  test('respects CAMOFOX_PORT', () => {
    process.env.CAMOFOX_PORT = '8080';
    const cfg = loadConfig();
    expect(cfg.port).toBe(8080);
  });
});
