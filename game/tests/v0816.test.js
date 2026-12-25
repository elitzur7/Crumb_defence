// v0.8.16: Phase A World 1 painterly art pilot APK, version 0.8.16 / versionCode 42.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/config.js';

const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('version is 0.8.16 (versionCode 42) and TEST_GRANTS stays on', () => {
  assert.equal(C.VERSION, '0.8.16');
  assert.equal(C.TEST_GRANTS, true);
  assert.equal(JSON.parse(rd('package.json')).version, '0.8.16');
  assert.match(rd('android/app/build.gradle'), /versionCode 42/);
  assert.match(rd('android/app/build.gradle'), /versionName "0.8.16"/);
});
