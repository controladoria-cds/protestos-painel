# Protestos: mapa
- `index.html` casca; `style.css` tema; `app.js` painel, tabela, filiais, importação, histórico (5 semanas, 5 meses), exportar HTML (arquivo único funcional)
- `parser.js` PDF (linhas) -> protestos; `build-seed.js` gera `seed.js` (local, fora do git, não carregado)
- `filiais.js` cadastro CNPJ -> código, nome, negócio, regional; gerado por `build-filiais.py <xlsx>`
- `assets/logo.png` logo JBS | Seara; `_ref/` texto dos 2 PDFs de exemplo
- `cidades.js` coordenadas cidade -> mapa (fallback: capital do estado); `brasil.js` contorno, gerado por `build-mapa.py`
- `teste-historico.js` valida rodízio do histórico (`node teste-historico.js`)
