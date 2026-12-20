# core — base comum dos apps

Uma só base visual e de código para Diário (nutri-bio), Estudos, MediControl, Compras, Planner e Minha Central.
Publicada no GitHub Pages em `https://westterj.github.io/core/`; cada app carrega daqui.

## Arquivos
- `css/tokens.css` — cores da família (marinho #003a70 + dourado #ffc20e), destaque de cada app, tema claro/escuro, fonte, espaços.
- `css/components.css` — botões, campos, cartões, avisos, login, menu lateral, barra inferior, tabela que vira cartões, toast e modal. Classes com prefixo `c-`.
- `js/icons.js` — ícones SVG em linha (`CoreIcons.icon('home')`).
- `js/core.js` — Supabase (configuração única), login pronto, `Core.esc`/`Core.html` (proteção de HTML), `Core.toast`, `Core.confirm`, tema e service worker.
- `demo/index.html` — vitrine de todos os apps.

## Como um app usa
```html
<html lang="pt-BR" data-app="nutri">
<link rel="stylesheet" href="https://westterj.github.io/core/css/tokens.css?v=1.0.1">
<link rel="stylesheet" href="https://westterj.github.io/core/css/components.css?v=1.0.1">
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>
<script src="https://westterj.github.io/core/js/icons.js?v=1.0.1"></script>
<script src="https://westterj.github.io/core/js/core.js?v=1.0.1"></script>
<script>
  Core.init({ app: 'nutri', name: 'Diário Nutricional', icon: 'leaf', mount: '#app',
              onSession: user => iniciarApp(user) });
</script>
```
Destaques: `nutri` verde, `estudos` azul, `medi` verde-azulado, `compras` laranja, `planner` roxo, `central` dourado escuro.

## Versões
Mudou a base? Suba a versão no `?v=` dos apps e anote aqui.
- 1.3.1 — --ink-3 mais escuro (#5a697f) para contraste AA (4,5:1) no branco e no fundo cinza.
- 1.3.0 — arquivo VERSION (versão atual da base; a verificação avisa apps com ?v= diferente) e tools/verificar/verificar.mjs: checagem automática dos apps (sintaxe, arquivos citados, lista offline, versão do cache, segredos, caixas do navegador), rodada pelo GitHub a cada publicação.
- 1.2.1 — .c-modal com margin:auto (janela centralizada também em apps cujo CSS zera a margem do <dialog>, como o Diário).
- 1.2.0 — js/dialogs.js: janelas de confirmação e digitação (CoreDialog.confirm/prompt/alert) no lugar de confirm() e prompt() do navegador; estilos .c-dialog em components.css.
- 1.1.0 — ícones target, ruler, zap, file, utensils, chevronsLeft (menu do Diário).
- 1.0.1 — color-scheme no tema (caixas de marcar e campos do navegador seguem claro/escuro).
- 1.0.0 — primeira versão (fase 2 do plano).
