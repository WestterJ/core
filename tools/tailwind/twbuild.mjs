// Gera CSS estático do Tailwind v4 só com as classes encontradas nos arquivos do app.
import { compile } from '/opt/npm-tools/node_modules/tailwindcss/dist/lib.mjs';
import fs from 'node:fs'; import path from 'node:path';
const [,, appDir, out, extraArg] = process.argv;
const TW = '/opt/npm-tools/node_modules/tailwindcss';
const files = [path.join(appDir,'index.html'), ...fs.readdirSync(path.join(appDir,'js')).filter(f=>f.endsWith('.js')).map(f=>path.join(appDir,'js',f))];
const text = files.map(f=>fs.readFileSync(f,'utf8')).join('\n');
const cands = new Set(text.match(/[A-Za-z0-9_:\-\[\]\/\.%#!]+/g));
const input = `@layer theme, base, components, utilities;\n@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/preflight.css" layer(base);\n@import "tailwindcss/utilities.css" layer(utilities);\n` + fs.readFileSync(extraArg ? path.resolve(extraArg) : path.join(path.dirname(new URL(import.meta.url).pathname),'theme-extra.css'),'utf8');
const c = await compile(input, { base: TW, loadStylesheet: async (id, base) => {
  const p = id === 'tailwindcss/theme.css' ? path.join(TW,'theme.css') : id === 'tailwindcss/utilities.css' ? path.join(TW,'utilities.css') : id === 'tailwindcss/preflight.css' ? path.join(TW,'preflight.css') : path.resolve(base,id);
  return { path: p, base: path.dirname(p), content: fs.readFileSync(p,'utf8') }; } });
const css = c.build([...cands]);
fs.writeFileSync(out, css); console.log('ok', css.length, 'bytes,', cands.size, 'candidatos');
