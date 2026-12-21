/** 把 lib/planner.mjs 打包成浏览器可直接加载的普通脚本（无外部依赖）。 */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(path.join(ROOT, 'lib', 'planner.mjs'), 'utf8');
assert.ok(!/^\s*import\s/m.test(source), '规划器不应依赖 Node 或浏览器外部模块');
const body = source.replace(/^export\s+/gm, '').replace(/<\/script/gi, '<\\/script');
const output = [
  '/* 由 tools/build-planner.mjs 生成：浏览器内的拾周规划器，与 lib/planner.mjs 同源。 */',
  '(function () {',
  "  'use strict';",
  body,
  '  Object.defineProperty(globalThis, "__SHIZHOU_PLANNER__", {',
  '    value: Object.freeze({ validateSnapshot, createLocalPlan, planLimit, validateAiPlan }),',
  '    configurable: false,',
  '    writable: false,',
  '  });',
  '})();',
].join('\n');
await writeFile(path.join(ROOT, 'planner.js'), output, 'utf8');
console.log(`已生成 planner.js（${Buffer.byteLength(output, 'utf8')} 字节）`);
