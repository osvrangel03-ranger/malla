import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isNewer, readUpdate } from '../src/lib/update.ts';

test('compara versiones por número, no por letra', () => {
  assert.ok(isNewer('0.6.10', '0.6.9'));
  assert.ok(isNewer('1.0.0', '0.99.99'));
  assert.ok(!isNewer('0.6.3', '0.6.3'));
  assert.ok(!isNewer('0.6.2', '0.6.3'));
});

test('avisa solo si hay algo nuevo y distingue lo obligatorio', () => {
  assert.equal(readUpdate({ version: '0.6.3', minimum: '0.6.3' }, '0.6.3'), null);
  assert.equal(readUpdate({ version: '0.7.0', minimum: '0.6.3' }, '0.6.3').required, false);
  assert.equal(readUpdate({ version: '0.7.0', minimum: '0.7.0' }, '0.6.3').required, true);
});

test('un archivo raro no rompe nada ni cambia el enlace', () => {
  for (const data of [null, 'x', {}, { version: 7 }, { version: '9.9.9/../x' }]) {
    assert.equal(readUpdate(data, '0.6.3'), null);
  }
  const { url } = readUpdate({ version: '0.7.0', url: 'https://otro.mx' }, '0.6.3');
  assert.equal(url, 'https://osvrangel03-ranger.github.io/malla/Malla-Beta.apk?v=0.7.0');
});
