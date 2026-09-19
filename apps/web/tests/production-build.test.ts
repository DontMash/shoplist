import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const webRoot = path.resolve(import.meta.dirname, '..');
const workspaceRoot = path.resolve(webRoot, '../..');

function buildProductionArtifacts(): void {
  execFileSync('pnpm', ['build'], { cwd: workspaceRoot, stdio: 'pipe' });
}

describe('production PWA artifacts', () => {
  it('contains a mutually referenced shell, manifest, worker, and precache', () => {
    buildProductionArtifacts();

    const dist = path.join(webRoot, 'dist');
    const index = readFileSync(path.join(dist, 'index.html'), 'utf8');
    const manifest = JSON.parse(readFileSync(path.join(dist, 'manifest.webmanifest'), 'utf8')) as {
      start_url: string;
      scope: string;
      icons: Array<{ src: string }>;
    };
    const worker = readFileSync(path.join(dist, 'service-worker.js'), 'utf8');

    expect(index).toContain('href="/manifest.webmanifest"');
    expect(index).toContain('src="/app.js"');
    expect(manifest).toMatchObject({ start_url: '/', scope: '/' });
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      expect(readFileSync(path.join(dist, icon.src.replace(/^\//, '')))).toBeTruthy();
    }
    expect(readFileSync(path.join(dist, 'app.js'))).toBeTruthy();
    expect(readFileSync(path.join(dist, 'app.css'))).toBeTruthy();
    expect(worker).toContain('SKIP_WAITING');
    expect(worker).toContain('clients.claim');
    expect(worker).toContain('"index.html"');
    expect(worker).toContain('"app.js"');
    expect(worker).toContain('"manifest.webmanifest"');
    expect(worker).toContain('notificationclick');
  }, 30_000);
});
