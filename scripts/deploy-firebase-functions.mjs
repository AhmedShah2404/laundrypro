#!/usr/bin/env node
/**
 * Builds Cloud Functions and deploys with the Firebase CLI.
 * Project ID: FIREBASE_PROJECT_ID env, else app.json → expo.extra.firebaseProjectId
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
  console.error(`
No Firebase project ID found.

  export FIREBASE_PROJECT_ID=your-project-id
  # or set expo.extra.firebaseProjectId in app.json

Then: npm run deploy:functions
`);
  process.exit(1);
}

console.log('Deploying Cloud Functions to Firebase project:', projectId);

let r = spawnSync('npm', ['run', 'build', '--prefix', join(root, 'functions')], {
  cwd: root,
  stdio: 'inherit',
});
if (r.status !== 0) process.exit(r.status ?? 1);

r = spawnSync(
  'npx',
  ['firebase', 'deploy', '--only', 'functions', '--project', projectId, '--non-interactive'],
  { cwd: root, stdio: 'inherit', env: process.env },
);
process.exit(r.status ?? 1);
