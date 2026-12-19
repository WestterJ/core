/* Base comum — dialogs.js (core 1.2.0)
   Janelas de confirmação e de digitação no design comum, no lugar de confirm() e prompt() do navegador.
   Independente: precisa só de components.css (classes c-modal, c-btn, c-input). Não usa Supabase.

     if (!(await CoreDialog.confirm({ title: 'Excluir registro', message: 'Não tem volta.', ok: 'Excluir', danger: true }))) return;
     const nome = await CoreDialog.prompt({ title: 'Renomear', label: 'Novo nome', value: atual });   // null = cancelou
     const s = await CoreDialog.prompt({ title: 'Nova senha', type: 'password', minLength: 6 });
     await CoreDialog.alert({ title: 'Pronto', message: 'Senha atualizada.' });

   confirm: true = botão principal; false = Cancelar, Esc ou clique fora.
   prompt:  texto digitado (sem espaços nas pontas) ou null. Opções: label, value, placeholder, type, minLength,
            mustEqual (o texto precisa ser igual a este, ex.: nome a excluir), validate(v) -> mensagem de erro ou ''. */
(function (g) {
  'use strict';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let uid = 0;

  function abrir(o, comCampo) {
    return new Promise(resolve => {
      const id = 'cdlg' + (++uid);
      const d = document.createElement('dialog');
      d.className = 'c-modal c-dialog';
      d.setAttribute('aria-labelledby', id + 't');
      const campo = comCampo ? `
        <label class="c-label" for="${id}i">${esc(o.label || '')}</label>
        <input class="c-input" id="${id}i" type="${o.type === 'password' ? 'password' : 'text'}" value="${esc(o.value || '')}"
          placeholder="${esc(o.placeholder || '')}" autocomplete="${o.type === 'password' ? 'new-password' : 'off'}" ${o.minLength ? `minlength="${o.minLength}"` : ''}>
        <p class="c-dialog__erro" id="${id}e" role="alert" hidden></p>` : '';
      d.innerHTML = `<form method="dialog" novalidate>
        <div class="c-modal__head"><h2 class="c-modal__title" id="${id}t">${esc(o.title || (comCampo ? 'Informe' : 'Confirmar'))}</h2></div>
        <div class="c-modal__body">${o.message ? `<p class="c-dialog__msg">${esc(o.message)}</p>` : ''}${campo}</div>
        <div class="c-modal__foot">
          ${o.cancel === false ? '' : `<button type="button" class="c-btn c-btn--secondary" data-v="no">${esc(o.cancel || 'Cancelar')}</button>`}
          <button type="submit" class="c-btn ${o.danger ? 'c-btn--danger' : 'c-btn--primary'}" data-v="yes">${esc(o.ok || (comCampo ? 'Salvar' : 'Confirmar'))}</button>
        </div></form>`;
      const input = d.querySelector('input'), erro = d.querySelector('.c-dialog__erro');
      let fechado = false;
      const fim = v => { if (fechado) return; fechado = true; d.close(); d.remove(); resolve(v); };
      const problema = v => {
        if (o.minLength && v.length < o.minLength) return `Use pelo menos ${o.minLength} caracteres.`;
        if (o.mustEqual != null && v !== String(o.mustEqual).trim()) return o.mustEqualMsg || 'O texto não confere.';
        if (o.required !== false && comCampo && !v) return 'Preencha o campo.';
        return typeof o.validate === 'function' ? (o.validate(v) || '') : '';
      };
      d.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        if (!comCampo) return fim(true);
        const v = input.value.trim(), p = problema(v);
        if (p) { erro.textContent = p; erro.hidden = false; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
        fim(v);
      });
      d.addEventListener('click', e => {
        if (e.target.closest('[data-v="no"]') || e.target === d) fim(comCampo ? null : false);
      });
      d.addEventListener('cancel', e => { e.preventDefault(); fim(comCampo ? null : false); });
      if (input) input.addEventListener('input', () => { erro.hidden = true; input.removeAttribute('aria-invalid'); });
      document.body.appendChild(d);
      d.showModal();
      (input || d.querySelector(o.danger ? '[data-v="no"]' : '[data-v="yes"]') || d.querySelector('[data-v="yes"]')).focus();
      if (input && input.value) input.select();
    });
  }

  const opts = o => (typeof o === 'string' ? { message: o } : (o || {}));
  g.CoreDialog = {
    confirm: o => abrir(opts(o), false),
    prompt: o => abrir(opts(o), true),
    alert: o => abrir(Object.assign({ ok: 'OK', cancel: false, title: 'Aviso' }, opts(o)), false).then(() => undefined),
    version: '1.2.0'
  };
})(window);
