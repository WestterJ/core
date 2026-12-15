# Tailwind sem CDN

Gera o CSS só com as classes que o app usa (lidas de `index.html` e `js/*.js`).
Usado pelo MediControl (`css/tw.css`); vale para qualquer app da família que use Tailwind.

```bash
# precisa do pacote tailwindcss v4 instalado (npm i tailwindcss); ajuste o caminho em twbuild.mjs se for outro
node twbuild.mjs ../../../MediControl ../../../MediControl/css/tw.css
```

- `theme-extra.css`: fonte Inter, paleta `slate` ligada às variáveis do tema (claro/escuro) e ajustes de compatibilidade com o Tailwind 3.
- `theme-extra-nutri.css`: para Diário e Estudos (paleta padrão, `dark:` pela classe `html.dark`). Uso: `node twbuild.mjs ../../../nutri-bio ../../../nutri-bio/css/tw.css theme-extra-nutri.css`
- Classe nova no app? Gere de novo e suba o `?v=` do `tw.css` no `index.html`.
- Classes montadas por partes no JavaScript (`'bg-' + cor`) não são encontradas: escreva a classe inteira.
