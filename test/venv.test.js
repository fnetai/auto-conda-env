import { test, expect } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import autoCondaEnv from '../.workspace/bun/dist/default/esm/index.js';

// A venv with one package from PyPI, in a folder of its own: created, then reused.
test('creates a venv with a package, then reuses it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'auto-conda-env-'));
  const envDir = join(dir, 'env');
  try {
    const args = { envDir, envType: 'venv', pythonVersion: '>=3.8', packages: [{ package: 'six' }] };
    const first = await autoCondaEnv(args);
    expect(first.envDir).toBe(envDir);
    expect(existsSync(first.pythonBin)).toBe(true);
    const out = execFileSync(first.pythonBin, ['-c', 'import six; print("six", six.__version__)'], { encoding: 'utf8' });
    expect(out.startsWith('six ')).toBe(true);

    const started = Date.now();
    const again = await autoCondaEnv(args);
    expect(again.pythonBin).toBe(first.pythonBin);
    expect(Date.now() - started).toBeLessThan(15000);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 300000);
