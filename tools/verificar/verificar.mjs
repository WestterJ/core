#!/usr/bin/env node
/* Base comum — verificação automática dos apps (rodada pelo GitHub a cada publicação).
   Uso: node verificar.mjs <pasta do app> [pasta do core]
   Erros (fazem a checagem falhar):
     - erro de sintaxe em arquivo .js ou em <script> dentro de .html
     - arquivo local citado no index.html (src/href) que não existe, inclusive ../core/...
     - arquivo da lista offline do service worker que não existe
     - versão do app diferente da versão do cache do service worker
     - chave secreta do Supabase no código (service_role / sb_secret_)
   Avisos (aparecem, mas não bloqueiam):
     - script ou CSS do app fora da lista offline do service worker (quando o SW tem lista)
     - ?v= de arquivo do app diferente da versão atual (esqueceu de atualizar)
     - confirm()/prompt()/alert() do navegador (use CoreDialog)
   Sem dependências: só Node 18+. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import os from 'node:os';

const app = path.resolve(process.argv[2] || '.');
const core = path.resolve(process.argv[3] || path.join(app, '..', 'core'));
const gh = !!process.env.GITHUB_ACTIONS;
let erros = 0, avisos = 0;
const rel = f => path.relative(app, f) || '.';
function erro(msg, arq) { erros++; console.log(gh ? `::error${arq ? ` file=${arq}` : ''}::${msg}` : `ERRO   ${arq ? arq + ': ' : ''}${msg}`); }
function aviso(msg, arq) { avisos++; console.log(gh ? `::warning${arq ? ` file=${arq}` : ''}::${msg}` : `AVISO  ${arq ? arq + ': ' : ''}${msg}`); }

const IGNORAR = new Set(['.git', 'node_modules', '.github', 'tools', 'vendor']);
function arquivos(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORAR.has(e.name) || e.name.startsWith('previa')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) arquivos(p, out); else out.push(p);
  }
  return out;
}
const todos = arquivos(app);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verif-'));
function sintaxe(codigo, nome, tipo = 'js') {
  const f = path.join(tmp, 'x' + Math.random().toString(36).slice(2) + (tipo === 'module' ? '.mjs' : '.js'));
  fs.writeFileSync(f, codigo);
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) {
    const m = String(e.stderr || e.message).split('\n').find(l => /Error/.test(l)) || 'erro de sintaxe';
    erro(`Erro de sintaxe: ${m.trim()}`, nome);
  }
}

// 1) Sintaxe dos .js e dos <script> internos
for (const f of todos.filter(f => f.endsWith('.js') && !f.endsWith('.min.js'))) sintaxe(fs.readFileSync(f, 'utf8'), rel(f));
const htmls = todos.filter(f => f.endsWith('.html'));
for (const f of htmls) {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1] || '', corpo = m[2];
    if (/\bsrc=/.test(attrs) || !corpo.trim() || /type=["'](application\/(ld\+)?json|text\/template)/i.test(attrs)) continue;
    sintaxe(corpo, rel(f) + ' (script interno)', /type=["']module/i.test(attrs) ? 'module' : 'js');
  }
}

// 2) Referências locais do index.html
const idxPath = path.join(app, 'index.html');
const idx = fs.existsSync(idxPath) ? fs.readFileSync(idxPath, 'utf8') : '';
const refs = [...idx.matchAll(/\b(?:src|href)=["']([^"'#]+)["']/gi)].map(m => m[1])
  .filter(u => !/^(https?:|data:|mailto:|tel:|javascript:|\/\/)/i.test(u) && !u.includes('${'));
function resolver(u) {
  const limpo = decodeURI(u.split('?')[0]);
  if (limpo.startsWith('../core/')) return path.join(core, limpo.slice('../core/'.length));
  return path.resolve(app, limpo);
}
for (const u of new Set(refs)) {
  const alvo = resolver(u);
  if (u.startsWith('../') && !u.startsWith('../core/')) continue; // outro app do domínio
  if (u.startsWith('../core/') && !fs.existsSync(core)) continue;
  if (!fs.existsSync(alvo) || (fs.statSync(alvo).isDirectory() && !fs.existsSync(path.join(alvo, 'index.html'))))
    erro(`O index.html cita "${u}", mas o arquivo não existe.`, 'index.html');
}

// 3) Service worker: lista offline e versão
const swNome = ['sw.js', 'service-worker.js'].find(n => fs.existsSync(path.join(app, n)));
let versao = null, versaoDoSW = false;
for (const f of todos.filter(f => f.endsWith('.js'))) {
  const m = fs.readFileSync(f, 'utf8').match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
  if (m) { versao = m[1]; break; }
}
if (swNome) {
  const sw = fs.readFileSync(path.join(app, swNome), 'utf8');
  if (!versao) { const m = sw.match(/\bVERSION\s*=\s*['"]([^'"]+)['"]/); if (m) { versao = m[1]; versaoDoSW = true; } }
  // Lista offline = todo caminho local entre aspas no SW (inclui cache.add('./x') fora da lista principal).
  const lista = new Set([...sw.matchAll(/['"`](\.{1,2}\/[^'"`\s]*)['"`]/g)].map(m => m[1]));
  for (const u of lista) {
    if (u.startsWith('../') && !u.startsWith('../core/')) continue;
    if (u.startsWith('../core/') && !fs.existsSync(core)) continue;
    const alvo = resolver(u);
    if (u === './' || u.endsWith('/')) continue;
    if (!fs.existsSync(alvo)) erro(`A lista offline cita "${u}", mas o arquivo não existe.`, swNome);
  }
  if (lista.size) {
    const naLista = new Set([...lista].map(u => u.split('?')[0].replace(/^\.\//, '')));
    for (const u of new Set(refs)) {
      const base = u.split('?')[0].replace(/^\.\//, '');
      if (u.startsWith('../') || !/\.(js|css)$/.test(base)) continue;
      if (!naLista.has(base)) aviso(`"${base}" é carregado pelo index.html mas não está na lista offline do ${swNome}.`, swNome);
    }
  }
  const usaConfig = /importScripts\(/.test(sw);
  if (versao && !usaConfig) {
    const dig = versao.replace(/\D/g, '');
    const nomesCache = [...sw.matchAll(/['"`]([^'"`]*)['"`]/g)].map(m => m[1]).filter(t => /\d/.test(t) && /[a-z]/i.test(t) && !t.includes('/'));
    const bate = nomesCache.some(t => t.replace(/\D/g, '').includes(dig)) || new RegExp(`VERSION\\s*=\\s*['"]${versao.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`).test(sw);
    if (dig && !bate) erro(`A versão do app é ${versao}, mas o nome do cache do ${swNome} não tem essa versão. Atualize o cache para os aparelhos receberem o código novo.`, swNome);
  }
}
if (versao) {
  for (const m of idx.matchAll(/\b(?:src|href)=["']((?!\.\.\/|https?:)[^"']+)\?v=([^"'&]+)["']/gi)) {
    if (!/^v?\d/i.test(m[2]) || m[2].replace(/^v/i, '') === versao.replace(/^v/i, '')) continue;
    if (versaoDoSW) erro(`"${m[1]}" usa ?v=${m[2]}, mas a versão no ${swNome} é ${versao}. Atualize a versão do service worker junto.`, swNome);
    else aviso(`"${m[1]}" usa ?v=${m[2]}, mas a versão do app é ${versao}.`, 'index.html');
  }
}

// 3b) Versão da base comum: os endereços ../core/...?v= devem usar a versão atual (arquivo core/VERSION),
//     para o navegador baixar a base nova em vez de usar uma cópia guardada.
const coreVer = fs.existsSync(path.join(core, 'VERSION')) ? fs.readFileSync(path.join(core, 'VERSION'), 'utf8').trim() : null;
if (coreVer && path.resolve(core) !== path.resolve(app)) {
  const fontes = [['index.html', idx]].concat(swNome ? [[swNome, fs.readFileSync(path.join(app, swNome), 'utf8')]] : []);
  for (const [nome, txt] of fontes) {
    for (const m of txt.matchAll(/\.\.\/core\/([\w\/.-]+)\?v=([\w.]+)/g)) {
      if (m[2] !== coreVer) aviso(`"../core/${m[1]}" usa ?v=${m[2]}; a base comum está na ${coreVer}.`, nome);
    }
  }
}

// 4) Segredos e caixas do navegador
for (const f of todos.filter(f => /\.(js|html|json|md)$/.test(f))) {
  const s = fs.readFileSync(f, 'utf8');
  if (/sb_secret_[A-Za-z0-9_-]{10,}|service_role["']?\s*[:=]\s*["']ey/i.test(s)) erro('Possível chave secreta do Supabase no código. Remova e gere outra chave no painel.', rel(f));
  if (/\.(js|html)$/.test(f)) {
    const linhas = s.split('\n');
    linhas.forEach((l, i) => {
      if (/(^|[^.\w])(confirm|prompt|alert)\s*\(\s*[^)\s]/.test(l) && !/^\s*(\/\/|\*)/.test(l) && !/CoreDialog\.(confirm|prompt|alert)/.test(l))
        aviso(`Caixa do navegador (confirm/prompt/alert) na linha ${i + 1}. Prefira CoreDialog.`, rel(f));
    });
  }
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${path.basename(app)}: ${erros} erro(s), ${avisos} aviso(s)${versao ? ` · versão ${versao}` : ''}`);
process.exit(erros ? 1 : 0);
