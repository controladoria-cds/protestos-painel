# Protestos
- App estático (sem build): `index.html` + `style.css` + `app.js` + `parser.js`. Dados em localStorage `protestos.v1`.
- Rodar: `python -m http.server 8765` na raiz, abrir `/index.html`.
- Repo publicado sem dados de protesto: `seed.js` e `_ref/` ficam locais (.gitignore) e `seed.js` não é carregado; usuário importa os PDFs. `filiais.js` vai fixo.
- Filial = "Código - Nome" via `filiais.js` (`python build-filiais.py <xlsx>`) + `S.filiais` (adicionadas na aba Importar). Negócio: JBS, Seara, Demais (SWIFT+Outras+sem cadastro).
- Parser lê o PDF de pesquisaprotesto.com.br; PDF não traz data do protesto: idade = desde 1ª importação.
- Tema bege claro + azul; regras UI globais em ~/.claude/rules/ui-regras.md. Não adicionar libs de gráfico.
- Histórico em `S.hist`: retrato por semana (5) e por mês (5, último do mês), gravado a cada importação. Exportar HTML embute app+dados (`window.__EXPORT`), somente leitura; precisa de http://localhost.
