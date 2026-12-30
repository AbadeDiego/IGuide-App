# Distribuição e roteiro de homologação

## Evidência local de 29 de dezembro de 2026

- 21 testes do app com os 13 áudios decodificados e conferência dos tempos de legenda. A checagem não avalia a qualidade da locução ou a exatidão linguística.
- 4 testes HTTP com PostgreSQL 19.0, consulta de todos os detalhes, resposta 404, saúde e recusa de escrita. Migrações aplicadas duas vezes sobre o mesmo banco, com contrato verificado.
- Expo Doctor 20/20, dependências do SDK, prebuild Android e iOS e exportação dos bundles Hermes e web.
- Chromium em 390 × 844 com navegação, acionamento do player, transcrição, inclusão e remoção dos salvos, recarga, mapa e descoberta por GPS simulado na Matriz. O navegador não valida o áudio do aparelho, o TalkBack, o VoiceOver ou os serviços nativos.
- Auditoria de produção sem avisos conhecidos no momento do teste. Há substituições de versões de css-select e minimatch no app. Revalidar com as próximas atualizações do Expo e react-native-svg.

## Versão 1.2.0

- Incluir as permissões de microfone e reconhecimento de fala na revisão de privacidade. Testar permissão negada ou revogada, ausência do pacote de idioma, comando em português sem rede e retorno após interrupção do áudio. Verificar o tratamento de dados pelo serviço do sistema.
- Conferir a licença das imagens e a identificação das recriações da Ponte e do Arquipélago. Validar a tradução automática com pessoas surdas fluentes em Libras.
- Em aparelho físico, medir o tempo até o primeiro sinal, memória e temperatura em sessões repetidas. Comparar consumo com GPS perto e longe dos pontos e com o guia parado. Conferir acesso a todos os controles e a leitura com fontes grandes, contraste, modo escuro, TalkBack e VoiceOver.

## Antes de enviar

1. Verificar disponibilidade e titularidade de `br.com.iguide.cabrobo` nas duas contas. O identificador vem do projeto original. Confirmar créditos, autorizações de mídia, nomes e coordenadas com a equipe de turismo.
2. Publicar política de privacidade e página de suporte com responsável, contato e práticas reais. Rever cópias de segurança, voz do sistema, registros de IP da API e eventuais serviços de vídeo. Preencher App Privacy e Segurança dos Dados após inspecionar a compilação final e os SDKs.
3. A localização durante o uso serve para as descobertas. Os avisos com tela bloqueada são opcionais e exigem acesso em segundo plano. Gravar vídeo demonstrando aviso, consentimento, ativação, descoberta e encerramento. Declarar a finalidade no Google Play, incluindo o serviço em primeiro plano. Validar o modo de localização em segundo plano no iOS. Se a necessidade não for aceita, retirar o recurso e as respectivas permissões antes de reenviar.
4. Em `Front_End`, vincular o projeto à organização correta com `npx eas-cli@latest init`. Configurar credenciais nas contas dos responsáveis. Gerar APK interno com `npx eas-cli@latest build --profile preview --platform android` e testar em iPhone provisionado com `npx eas-cli@latest build --profile preview --platform ios`. O perfil simulator serve ao simulador iOS.
5. Executar a matriz abaixo. Registrar aparelho, versão do sistema, resultado e evidência por caso. Repetir na versão candidata criada com `npx eas-cli@latest build --profile production --platform all`. Conferir identificadores, versões, SDK alvo, assinatura, manifesto de privacidade, permissões efetivas e suporte a páginas de 16 KB no Android.
6. Validar no TestFlight e no teste interno do Play Console, conferir relatórios de falhas e pré-lançamento. Verificar exigência de teste fechado para a conta. Preparar capturas da versão real, descrição, classificação etária, declaração de conteúdo, criptografia e acesso para revisão. A decisão cabe às lojas.

## Matriz pendente em Android e iOS

| Cenário | Resultado esperado |
| --- | --- |
| Instalação limpa em modo avião | Abrir mapa, fotos e 13 histórias. Áudio, legendas e transcrições disponíveis |
| GPS recusado, aproximado, indisponível ou revogado | Navegação continua e não há descobertas com precisão pior que 75 m |
| Matriz, coordenadas -8.52061, -39.30717 | Registrar uma descoberta, evitar aviso duplicado e manter progresso ao reabrir |
| Notificações recusadas | Guia em tela permanece utilizável |
| Tela bloqueada e retorno | Somente após consentimento, testar aviso, toque na notificação, parada e ausência de novas atualizações |
| Player | Interrupções por chamada, fone Bluetooth, pausa, avanço, velocidade, repetição, audiodescrição e sincronismo |
| Acessibilidade | Testar foco, texto ampliado, contraste, TalkBack, VoiceOver e telas pequenas |
| Salvos e persistência | Adicionar, reabrir, remover e conferir após reiniciar |
| Rede indisponível, lenta ou catálogo inválido | Preservar catálogo anterior sem expor coordenadas |
| Estabilidade | Testar retomada, baixo armazenamento, memória, bateria, ANR e encerramento do processo |

### Notas para a equipe de revisão

Não é necessário login. Em Explorar, abra uma história e toque em Ouvir história. As narrações estão disponíveis fora de Cabrobó. A tela Guia permite iniciar e parar o passeio. Para conferir as descobertas, use as coordenadas da Matriz indicadas acima.

[Diretrizes da Apple](https://developer.apple.com/app-store/review/guidelines/) · [Localização em segundo plano no Google Play](https://support.google.com/googleplay/android-developer/answer/9799150?hl=pt-BR) · [SDK alvo](https://support.google.com/googleplay/android-developer/answer/16561298?hl=pt-BR)
