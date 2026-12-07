#!/usr/bin/env node
/**
 * One glance: billing, Firestore/Functions deploy hints, emulator env.
 */
import { readFileSync, existsSync } from 'fs';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const project =
  process.env.FIREBASE_PROJECT_ID?.trim() ||
  (() => {
    try {
      return String(JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'))?.expo?.extra?.firebaseProjectId ?? '').trim();
    } catch {
      return '';
    }
  })();

console.log('Firebase doctor — project:', project || '(unknown)');
console.log('');

const gcloud = spawnSync('gcloud', ['billing', 'projects', 'describe', project, '--format=json'], {
  encoding: 'utf8',
});
if (gcloud.status !== 0) {
  console.log('Billing: could not run `gcloud billing projects describe` (install Google Cloud SDK + `gcloud auth login`).');
} else {
  try {
    const j = JSON.parse(gcloud.stdout || '{}');
    console.log('Billing enabled:', j.billingEnabled === true ? 'yes (can deploy Functions)' : 'no');
    if (!j.billingEnabled) {
      console.log('  → Upgrade: https://console.firebase.google.com/project/' + project + '/usage/details');
    }
  } catch {
    console.log('Billing: (parse error)');
  }
}

console.log('');
console.log('.env (emulators):', existsSync(join(root, '.env')) ? 'present' : 'missing — copy .env.example');
if (existsSync(join(root, '.env'))) {
  const env = readFileSync(join(root, '.env'), 'utf8');
  console.log(
    '  EXPO_PUBLIC_USE_FIREBASE_EMULATORS:',
    env.includes('EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true') ? 'true' : 'not true / commented',
  );
}

console.log('');
console.log('Commands:');
console.log('  npm run deploy:firestore   — rules + indexes (works on Spark)');
console.log('  npm run deploy:functions   — needs Blaze');
console.log('  npm run firebase:emulators — local Auth + Firestore + Functions');
