// Coordenadas [lat, lon] para localizar filiais no mapa. Chave: nome sem acento, maiúsculo.
// Cidade que não está aqui cai na capital do estado (UFCAP). Para incluir uma, adicione uma linha.
window.CIDADES = {
  'MACEIO': [-9.67, -35.74], 'RIO LARGO': [-9.48, -35.85], 'SAO GONCALO': [-12.43, -38.97], 'BRASILIA': [-15.79, -47.88],
  'VILA VELHA': [-20.33, -40.29], 'GOIANIA': [-16.69, -49.26], 'FLAMBOYANT': [-16.71, -49.24], 'CAMPO GRANDE': [-20.47, -54.62],
  'DOURADOS': [-22.22, -54.81], 'TANGARA DA SERRA': [-14.62, -57.49], 'VARZEA GRANDE': [-15.65, -56.13], 'IPOJUCA': [-8.40, -35.06],
  'JACAREZINHO': [-23.16, -49.97], 'DUQUE DE CAXIAS': [-22.79, -43.31], 'RIO DE JANEIRO': [-22.91, -43.17],
  'BOM RETIRO SUL': [-29.60, -51.95], 'NOVA SANTA RITA': [-29.85, -51.28], 'FLORIANOPOLIS': [-27.60, -48.55], 'ITAJAI': [-26.91, -48.66],
  'SAO JOSE': [-27.59, -48.63], 'AMPARO': [-22.70, -46.77], 'BARUERI': [-23.51, -46.88], 'ALDEIA DA SERRA': [-23.47, -46.85],
  'BOTUCATU': [-22.89, -48.45], 'CAIEIRAS': [-23.36, -46.74], 'FRANCO DA ROCHA': [-23.32, -46.73], 'GUARULHOS': [-23.45, -46.53],
  'INDAIATUBA': [-23.09, -47.22], 'ITANHAEM': [-24.18, -46.79], 'ITAQUA': [-23.49, -46.35], 'ITAQUAQUECETUBA': [-23.49, -46.35],
  'LINS': [-21.67, -49.74], 'OSASCO': [-23.53, -46.79], 'SANTO ANDRE': [-23.66, -46.53], 'SANTOS': [-23.96, -46.33],
  'SAO PAULO': [-23.55, -46.63], 'SP ANHANGUERA': [-23.50, -46.75], 'SOROCABA': [-23.50, -47.46], 'TAUBATE': [-23.03, -45.56],
  'VOTUPORANGA': [-20.42, -49.97], 'BEBEDOURO': [-20.95, -48.48], 'CURITIBA': [-25.43, -49.27], 'PORTO ALEGRE': [-30.03, -51.23],
  'BELO HORIZONTE': [-19.92, -43.94], 'SALVADOR': [-12.97, -38.50], 'RECIFE': [-8.05, -34.88], 'FORTALEZA': [-3.73, -38.52],
  'CUIABA': [-15.60, -56.10], 'RONDONOPOLIS': [-16.47, -54.64], 'CAMPINAS': [-22.91, -47.06], 'RIBEIRAO PRETO': [-21.18, -47.81],
  'LONDRINA': [-23.31, -51.16], 'MARINGA': [-23.42, -51.94], 'CASCAVEL': [-24.96, -53.46], 'CHAPECO': [-27.10, -52.62],
  'JARAGUA DO SUL': [-26.49, -49.07], 'GASPAR': [-26.93, -48.96], 'LAJEADO': [-29.47, -51.96], 'PASSO FUNDO': [-28.26, -52.41],
  'RIO VERDE': [-17.80, -50.92], 'MINEIROS': [-17.57, -52.55], 'ANAPOLIS': [-16.33, -48.95], 'UBERLANDIA': [-18.92, -48.28],
  'BELEM': [-1.46, -48.50], 'MANAUS': [-3.12, -60.02], 'SAO LUIS': [-2.53, -44.30], 'TERESINA': [-5.09, -42.80],
  'NATAL': [-5.79, -35.21], 'JOAO PESSOA': [-7.12, -34.86], 'ARACAJU': [-10.91, -37.07], 'PALMAS': [-10.18, -48.33],
  'PORTO VELHO': [-8.76, -63.90], 'RIO BRANCO': [-9.97, -67.81], 'BOA VISTA': [2.82, -60.67], 'MACAPA': [0.03, -51.07], 'VITORIA': [-20.32, -40.34]
};
window.UFCAP = {
  AC: [-9.97, -67.81], AL: [-9.67, -35.74], AP: [0.03, -51.07], AM: [-3.12, -60.02], BA: [-12.97, -38.50], CE: [-3.73, -38.52],
  DF: [-15.79, -47.88], ES: [-20.32, -40.34], GO: [-16.69, -49.26], MA: [-2.53, -44.30], MT: [-15.60, -56.10], MS: [-20.47, -54.62],
  MG: [-19.92, -43.94], PA: [-1.46, -48.50], PB: [-7.12, -34.86], PR: [-25.43, -49.27], PE: [-8.05, -34.88], PI: [-5.09, -42.80],
  RJ: [-22.91, -43.17], RN: [-5.79, -35.21], RS: [-30.03, -51.23], RO: [-8.76, -63.90], RR: [2.82, -60.67], SC: [-27.60, -48.55],
  SP: [-23.55, -46.63], SE: [-10.91, -37.07], TO: [-10.18, -48.33]
};
