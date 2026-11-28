import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { avatares, avatarValido } from '../src/lib/avatares.ts';
assert.equal(avatares.length, 12);
assert.equal(new Set(avatares.map(a => a.id)).size, 12);
for (const a of avatares) {
  assert.ok(avatarValido(a.id));
  assert.ok(existsSync(new URL(`../public/avatars/${a.id}.svg`, import.meta.url)));
}
for (const invalid of ['../x', 'desconocido', null, 5]) assert.equal(avatarValido(invalid), false);
assert.ok(avatarValido(''));
