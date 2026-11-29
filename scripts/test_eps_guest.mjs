// Run with an eps-guest Wasm build. Use the repository's own font as the reference.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Pscat } from '../web/pscat.js';

const wasm = readFileSync(process.argv[2]);
assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(wasm)), []);
const font = readFileSync(new URL('../fonts/LiberationSans-Regular.ttf', import.meta.url));
const chunks = [];
for (let i = 0; i < font.length; i += 8192) {
  // Each string has the legacy Type 42 pad byte.
  chunks.push('<' + font.subarray(i, i + 8192).toString('hex') + '00>');
}
const glyph = '12 12 moveto';
const reference = await Pscat.instantiate(wasm);
assert.equal(reference.run('/Helvetica findfont 32 scalefont setfont ' + glyph + ' (B) show', 64, 64), 0);
assert.ok(reference.pixels().some(value => value === 0));

const ps = await Pscat.instantiate(wasm);
// Give byte 65 a name that has no Unicode mapping. Only the explicit index selects B.
const program = `/Probe << /FontType 42 /FontMatrix [1 0 0 1 0 0]
  /Encoding 256 array dup 65 /custom put
  /CharStrings << /.notdef 0 /custom 37 >> /sfnts [${chunks.join('\n')}]
  >> definefont 32 scalefont setfont ${glyph} (A) show`;
assert.equal(ps.run(program, 64, 64, 1, {pdf: true}), 0, ps.error);
assert.deepEqual(ps.pixels(), reference.pixels());
assert.match(Buffer.from(ps.pdf()).toString('latin1'), /\/Resources\s*<</);
