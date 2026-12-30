// Intervalos de silêncio verificados no MP3 (s). A chave é o início da
// próxima legenda. Só há espera se a Lia ainda estiver na frase anterior.
export const cuePauses = {
  'ilha-assuncao': {
    '8.74': [8.71, 8.78],
    '39.16': [39.11, 39.19],
    '55.54': [55.485, 55.53]
  },
  'captacao-eixo-norte': {'19.24': [19.01, 19.16], '45.96': [45.625, 45.673]},
  'matriz': {'8.92': [8.66, 8.78], '34.14': [34.08, 34.13], '59.12': [58.84, 58.98]},
  'morro': {'11.42': [11.27, 11.33], '32.46': [32.35, 32.42]},
  'ponte': {'17.46': [17.38, 17.45], '35.01': [34.77, 34.85], '43.16': [43.04, 43.15]},
  'nova-geracao': {'19.06': [18.87, 18.97], '57.23': [57.16, 57.22]},
  'balneario-dg': {'4.84': [4.62, 4.74], '52.16': [51.86, 52.03]},
  'arquipelago': {'49.1': [48.82, 48.98]}
};

// Nomes sem silêncio completo na troca de legenda. Centro de uma
// janela de 40 ms de baixa energia na gravação original (segundos).
export const quietPoints = {
  'captacao-eixo-norte': {'2.9': 2.865},
  'nova-geracao': {'40.7': 40.629}
};
