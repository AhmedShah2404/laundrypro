#!/usr/bin/env node
/**
 * Deploys Firestore (rules + indexes). Does not require Blaze.
 * Cloud Functions: run `npm run deploy:functions` after upgrading to Blaze.
 */
import { readFileSync } from 'fs';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function getProjectId() {
  const env = process.env.FIREBASE_PROJECT_ID?.trim();
  if (env) return env;
  try {
    const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
    return String(app?.expo?.extra?.firebaseProjectId ?? '').trim();
  } catch {
    return '';
  }
}

const projectId = getProjectId();
if (!projectId) {
  console.error('Set FIREBASE_PROJECT_ID or app.json expo.extra.firebaseProjectId');
  process.exit(1);
}

console.log('Deploying Firestore (rules + indexes) to', projectId);

const r = spawnSync(
  'npx',
  ['firebase', 'deploy', '--only', 'firestore', '--project', projectId, '--non-interactive'],
  { cwd: root, stdio: 'inherit', env: process.env },
);
process.exit(r.status ?? 1);
