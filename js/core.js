/* Base comum — core.js
   Um só lugar para: configuração do Supabase, login, proteção de HTML, avisos, confirmação,
   tema claro/escuro e service worker. Carregar depois do supabase-js e do icons.js.

   Uso mínimo num app:
     Core.init({ app: 'nutri', name: 'Diário Nutricional', version: 'V62', icon: 'leaf',
                 subtitle: 'Entre para acessar seus registros.', google: true,
                 onSession: user => iniciarApp(user), onSignOut: () => location.reload() });
*/
(function (g) {
  'use strict';

  /* Configuração pública única (chave publishable; nunca use service_role/secret no navegador). */
  const SUPABASE = {
    url: 'https://ytsabhbkywymtevkeokg.supabase.co',
    key: 'sb_publishable_cyIolmmdF5zKN0rAOJQOXg_ECcSq7z6'
  };

  const state = { client: null, user: null, opts: {} };
  const $ = (sel, root) => (root || document).querySelector(sel);
  const icon = (n, c) => (g.CoreIcons ? g.CoreIcons.icon(n, c) : '');

  /* ---------- Proteção de HTML ---------- */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* Modelo com escape automático: Core.html`<b>${nome}</b>`; use Core.raw(x) para HTML já seguro. */
  function raw(s) { return { __raw: String(s) }; }
  function html(strings, ...vals) {
    return strings.reduce((out, s, i) => {
      if (i === 0) return s;
      const v = vals[i - 1];
      const piece = v && v.__raw !== undefined ? v.__raw : Array.isArray(v) ? v.map(x => (x && x.__raw !== undefined ? x.__raw : esc(x))).join('') : esc(v);
      return out + piece + s;
    }, '');
  }

  /* ---------- Avisos ---------- */
  function toast(msg, type, ms) {
    let box = $('.c-toasts');
    if (!box) { box = document.createElement('div'); box.className = 'c-toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div');
    const kind = type || 'info';
    const ic = { ok: 'check', danger: 'alert', warn: 'alert', info: 'info' }[kind] || 'info';
    t.className = 'c-toast c-toast--' + kind;
    t.innerHTML = icon(ic) + '<span>' + esc(msg) + '</span>';
    box.appendChild(t);
    setTimeout(() => t.remove(), ms || (kind === 'danger' ? 6000 : 3500));
  }

  /* ---------- Confirmação (substitui confirm()) ---------- */
  function confirmar(opts) {
    const o = typeof opts === 'string' ? { message: opts } : (opts || {});
    return new Promise(resolve => {
      const d = document.createElement('dialog');
      d.className = 'c-modal';
      d.innerHTML = html`<div class="c-modal__head"><h2 class="c-modal__title">${o.title || 'Confirmar'}</h2></div>
        <div class="c-modal__body">${o.message || ''}</div>
        <div class="c-modal__foot">
          <button type="button" class="c-btn c-btn--secondary" value="no">${o.cancel || 'Cancelar'}</button>
          <button type="button" class="c-btn ${o.danger ? 'c-btn--danger' : 'c-btn--primary'}" value="yes">${o.ok || 'Confirmar'}</button>
        </div>`;
      const done = v => { d.close(); d.remove(); resolve(v); };
      d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) done(b.value === 'yes'); else if (e.target === d) done(false); });
      d.addEventListener('cancel', e => { e.preventDefault(); done(false); });
      document.body.appendChild(d);
      d.showModal();
      d.querySelector('[value="yes"]').focus();
    });
  }

  /* ---------- Tema ---------- */
  const THEME_KEY = 'core.theme';
  function applyTheme(t) {
    const v = t || safeGet(THEME_KEY) || 'auto';
    if (v === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', v);
    const dark = v === 'dark' || (v === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#001f3d' : '#003a70');
    return v;
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    const dark = cur ? cur === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    safeSet(THEME_KEY, next);
    return applyTheme(next);
  }
  function safeGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }

  /* ---------- Supabase ---------- */
  function client() {
    if (state.client) return state.client;
    if (!g.supabase || !g.supabase.createClient) throw new Error('supabase-js não carregou.');
    /* Mesma chave de sessão em todos os apps do domínio = login único (fase 6). */
    state.client = g.supabase.createClient(SUPABASE.url, SUPABASE.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    return state.client;
  }

  /* ---------- Login ---------- */
  const GOOGLE_G = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  const AUTH_MSG = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
    'User already registered': 'Este e-mail já tem conta. Use "Entrar" ou "Esqueci a senha".',
    'Password should be at least 6 characters': 'A senha precisa ter pelo menos 6 caracteres.'
  };
  const authMsg = e => AUTH_MSG[e && e.message] || (e && /leaked|pwned|compromised/i.test(e.message) ? 'Essa senha apareceu em vazamentos conhecidos. Escolha outra.' : 'Não foi possível concluir. Tente de novo.');

  function renderLogin(target) {
    const o = state.opts;
    const root = typeof target === 'string' ? $(target) : (target || document.body);
    root.innerHTML = html`<main class="c-login" aria-labelledby="c-login-title">
      <div class="c-login__card">
        <header class="c-login__head">
          <span class="c-mark">${raw(icon(o.icon || 'grid'))}</span>
          <h1 class="c-login__title" id="c-login-title">${o.name}</h1>
          <p class="c-login__sub">${o.subtitle || 'Entre para acessar seus dados.'}</p>
        </header>
        <form class="c-login__body" novalidate>
          <div class="c-field"><label class="c-label" for="c-email">E-mail</label>
            <input class="c-input" id="c-email" type="email" autocomplete="email" inputmode="email" placeholder="voce@exemplo.com" required></div>
          <div class="c-field"><label class="c-label" for="c-pass">Senha</label>
            <input class="c-input" id="c-pass" type="password" autocomplete="current-password" placeholder="Sua senha" minlength="6" required></div>
          <button class="c-btn c-btn--primary c-btn--block" type="submit" data-act="login">Entrar</button>
          ${o.google ? raw('<div class="c-login__or">ou</div><button class="c-btn c-btn--secondary c-btn--block" type="button" data-act="google">' + GOOGLE_G + ' Continuar com Google</button>') : ''}
          <div class="c-login__row">
            <button class="c-btn c-btn--ghost" type="button" data-act="signup">Criar conta</button>
            <button class="c-btn c-btn--ghost" type="button" data-act="reset">Esqueci a senha</button>
          </div>
          <div class="c-login__msg" role="status" aria-live="polite"></div>
        </form>
      </div>
    </main>`;
    const form = $('form', root), msg = $('.c-login__msg', root);
    const show = (text, kind) => { msg.innerHTML = text ? html`<div class="c-note c-note--${kind || 'danger'}">${text}</div>` : ''; };
    const busy = (btn, on) => { btn.classList.toggle('is-loading', on); btn.disabled = on; };
    form.addEventListener('submit', e => { e.preventDefault(); run('login', $('[data-act="login"]', root)); });
    root.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && b.type === 'button') run(b.dataset.act, b); });

    async function run(act, btn) {
      const email = $('#c-email', root).value.trim(), pass = $('#c-pass', root).value;
      const sb = client(); show('');
      if (act === 'google') {
        busy(btn, true);
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href.split('#')[0] } });
        if (error) { busy(btn, false); show(authMsg(error)); }
        return;
      }
      if (!email) return show('Informe o e-mail.');
      if (act === 'reset') {
        busy(btn, true);
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
        busy(btn, false);
        return error ? show(authMsg(error)) : show('Enviamos um link para redefinir a senha.', 'ok');
      }
      if (pass.length < 6) return show('A senha precisa ter pelo menos 6 caracteres.');
      busy(btn, true);
      const r = act === 'signup'
        ? await sb.auth.signUp({ email, password: pass, options: { emailRedirectTo: location.href.split('#')[0] } })
        : await sb.auth.signInWithPassword({ email, password: pass });
      busy(btn, false);
      if (r.error) return show(authMsg(r.error));
      if (act === 'signup' && !r.data.session) show('Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.', 'ok');
    }
  }

  async function signOut() { try { await client().auth.signOut(); } finally { if (state.opts.onSignOut) state.opts.onSignOut(); } }

  /* ---------- Service worker (cada app limpa só o próprio cache) ---------- */
  function registerSW(path) {
    if (!('serviceWorker' in navigator)) return;
    addEventListener('load', () => navigator.serviceWorker.register(path || './sw.js').catch(() => {}));
  }

  /* ---------- Início ---------- */
  async function init(opts) {
    state.opts = Object.assign({ app: 'estudos', name: 'App', icon: 'grid', google: true, mount: '#app' }, opts);
    document.documentElement.setAttribute('data-app', state.opts.app);
    document.body.classList.add('c-body');
    applyTheme();
    const sb = client();
    let started = false;
    const enter = user => { state.user = user; if (!started) { started = true; state.opts.onSession && state.opts.onSession(user); } };
    sb.auth.onAuthStateChange((ev, session) => {
      if (session && session.user) enter(session.user);
      else if (ev === 'SIGNED_OUT') { started = false; state.user = null; renderLogin(state.opts.mount); }
    });
    const { data } = await sb.auth.getSession();
    if (data.session) enter(data.session.user); else renderLogin(state.opts.mount);
  }

  g.Core = { init, client, renderLogin, signOut, esc, html, raw, toast, confirm: confirmar, applyTheme, toggleTheme, registerSW, icon, get user() { return state.user; }, SUPABASE };
})(window);
