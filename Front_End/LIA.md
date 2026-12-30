# Libras com Lia

Ao abrir o iGuide, escolha **Ativar acessibilidade**. Se preferir ativar mais tarde, toque em **Aa** no cabeçalho. As preferências de leitura e das legendas ficam no aparelho. A escolha é lembrada após reiniciar. A descrição de cada foto usa a voz do sistema e tem alternativa em texto.

Abra um dos 13 atrativos na lista, no mapa, no guia ou em Salvos e escolha **Libras com Lia**. A voz nativa e a audiodescrição param antes de o player local assumir a narração. A Lia inicia no começo da frase atual. Ao fechar, a posição e a velocidade escolhida voltam ao player nativo em pausa. As dez fichas sem narração usam a tradução do resumo. A tradução automática e a datilologia requerem revisão por pessoas fluentes em Libras.

- **Lia** permite ajustar tamanho e posição. Use **Centralizar** para restaurar o enquadramento.
- **Auto** ajusta a resolução conforme o dispositivo e a fluidez da animação. A opção **Leve** reduz o custo gráfico. **Nítido** aumenta a resolução.
- **CC** alterna as legendas. **Aa** oferece tamanho, contraste, posição, cores e transparência. Confirme com **OK**.
- Em tela cheia, os controles se ocultam após 3,2 segundos de reprodução e reaparecem ao toque. Com leitor de tela nativo ou interação por teclado, os controles continuam acessíveis.
- O tempo da fala determina a legenda. O avanço das glosas ajusta suavemente os gestos e o ritmo da narração. Se um nome soletrado exige mais tempo, a fala pode esperar no silêncio entre duas frases. O teste de mídia confirma no áudio cada janela de silêncio utilizada. Um salto recomeça a frase para preservar o sinal completo. O alinhamento é aproximado. O player espera voz e gestos terminarem.
- A tradução funciona sem rede em compilações nativas. Se o aparelho não inicializar WebGL e WebAssembly, a transcrição ou o resumo permanecem disponíveis. Em aparelhos com pouca memória, teste a opção Leve.

## Encerramento e sincronização

No Android a primeira abertura cria uma WebView para a atividade. Ao sair, o player interrompe a cena e o áudio, cancela eventos e animações e libera as URLs temporárias. A mesma WebView passa a exibir uma página local vazia, sem controles acessíveis ou scripts. Cada sessão tem um identificador para descartar eventos atrasados. O teste no emulador verifica o log do Chromium depois de cada fechamento e depois da volta ao guia.

O arquivo `lia/pauses.js` registra intervalos curtos medidos no áudio, inclusive na passagem de São Francisco para o território Truká na Ilha de Assunção. Se a datilologia ainda estiver em curso, a narração espera no silêncio. Se a Lia se adiantar, a fala continua enquanto a Lia espera na mudança de glosa. Ao trocar uma gravação, revise os intervalos e rode os testes de mídia com FFmpeg.

## Origem e preparação

O plugin Expo em `lia/withLia.js` empacota os recursos nas pastas de assets do Android e do iOS durante o prebuild. O primeiro build precisa de Git e acesso ao [iGuide na revisão original](https://github.com/AbadeDiego/iGuide/tree/9ded572c31ba5be4c8b33f64c7fbf024aab449b1/web/lia) ou de `IGUIDE_LIA_DIR` apontando para os 28 arquivos .part dessa revisão. O script verifica o SHA-256, guarda uma cópia local ignorada pelo Git e separa o dicionário comum e os sinais por ficha. O player nativo e a Lia usam uma única cópia dos MP3 locais. A preparação divide o motor em blocos de até 1,5 MiB e compartilha sinais usados por mais de uma ficha. Não depende de um site publicado. Os arquivos gerados incluem o modelo Lia adaptado de Hosana, o motor e os sinais do VLibras. Confirme as licenças e créditos de redistribuição antes das lojas.

## Testes

Com Node 24, execute na pasta Front_End em uma cópia limpa.

```sh
npm ci
npm run lia
CHECK_MEDIA=1 npm test
npx expo-doctor@latest
npx expo prebuild --no-install
npx expo export --platform all
python -m pip install playwright
python -m playwright install chromium
python test/lia_browser.py
```

A checagem de mídia exige FFmpeg. O teste de navegador usa o avatar real em Chromium com WebGL e a interface Expo para web. O teste Android em `test/emulator.sh` usa uma instalação nova em emulador descartável com KVM e APK x86_64 local. Não rode esse script em aparelho pessoal. O Expo Go não inclui o diretório nativo gerado. Refaça o prebuild ao alterar áudio, glosas ou motor. A nova versão requer binário atualizado. Teste também VoiceOver, TalkBack, interrupções por chamadas, rotação, consumo de memória, sincronismo em aparelhos físicos e a qualidade linguística das 23 fichas.

### Reprodução integral

Depois de preparar a Lia, use `CHROMIUM=/caminho/do/chromium python test/lia_tour.py` com Playwright. Sem argumentos, o teste toca todas as 13 narrações sem rede. Para conferir uma seleção, acrescente os identificadores, por exemplo `padre-cicero ponte`. A variável CHROMIUM é opcional com o Chromium instalado pelo Playwright.

O teste informa a maior demora amostrada na atualização das legendas e estima em segundos o quanto a glosa atual ficou fora da janela da frase. A estimativa usa o contador de glosas do motor. A revisão de fluência e significado requer avaliação humana.
