# iGuide Cabrobó

Guia de bolso para Android e iOS, derivado do [iGuide](https://github.com/AbadeDiego/iGuide/tree/9ded572c31ba5be4c8b33f64c7fbf024aab449b1). O aplicativo usa componentes React Native e preserva as mídias e os mapas locais da base Expo. As legendas vêm da versão web. A Lia 3D usa o motor VLibras local dentro do app. [Acessibilidade e testes](Front_End/LIA.md).

| Componente | Versão |
| --- | --- |
| Expo | 58.1.5 |
| React Native | 0.88.2, conforme a matriz do SDK 58 |
| React | 19.3.0 |
| NestJS | 12.8.0 |
| Prisma ORM | 8.0.1 |
| PostgreSQL | 19 |
| Node.js | 24 |

## Versão 1.2.0 · build 3

O pacote reúne as melhorias de desempenho e estabilidade da 1.1 e a interface da 1.2.

- Em **Explorar**, deslize pelas fotos ou use as setas. A busca aceita nomes e categorias sem exigir acentos. Com o guia ativo, a lista mostra os pontos mais próximos.
- No **Mapa**, toque em uma foto para ver os atrativos. Amplie com os botões ou com dois dedos. Arraste a imagem ampliada. **Como chegar** envia apenas o destino escolhido ao aplicativo externo de mapas.
- Na história, use a seta para baixo para ouvir enquanto explora. Toque na miniatura para expandir. O player guarda a posição localmente e reinicia as histórias concluídas. A reprodução ao bloquear a tela permanece desabilitada.
- A aparência acompanha o sistema. Em **Aa**, ative as opções de leitura, alto contraste e legendas. [Ajustes da Lia](Front_End/LIA.md).
- Na compilação nativa, toque no microfone de **Explorar** e diga “mapa”, “guia”, “salvos” ou o nome de um local. Na história, **Voz** aceita “ouvir”, “pausar”, “avançar dez segundos”, “voltar dez segundos”, “salvar”, “Libras” ou “voltar”. A narração pausa para escutar. O iGuide solicita o reconhecimento local em pt-BR e não salva gravações. Sem o recurso ou sem permissão, use os controles manuais.
- O GPS de primeiro plano reduz a frequência fora da região de interesse. Quando o serviço opcional de segundo plano está ativo, a interface reutiliza suas coordenadas. A atualização remota preserva as transcrições e os resumos sincronizados com a versão instalada.

## Aplicativo

Em `Front_End`, execute `npm ci`, `npm run lia`, `npm test` e `npx expo-doctor@latest`. Com Android Studio e SDK instalados use `npm run android`. Em macOS com Xcode e CocoaPods use `npm run ios`. Teste a localização em segundo plano com uma compilação nativa. O navegador e o Expo Go têm limitações para esse recurso.

Os 13 áudios, fotografias, mapas e as 10 fichas adicionais acompanham o aplicativo. Salvos e descobertas são independentes. O catálogo funciona sem internet ou login. Para atualizar os textos, configure `EXPO_PUBLIC_API_URL` com a URL HTTPS que termina em `/api/v1` antes de gerar os pacotes. Não coloque segredos em variáveis públicas. Sem URL, o app usa o catálogo local. A atualização do servidor deve manter os identificadores e o conteúdo compatível com as narrações.

Consulte o [roteiro de publicação](LOJAS.md) antes de distribuir.

## API e banco

Use um banco novo e dedicado ao aplicativo. O histórico SQL em `backend-nest/prisma/migrations` inclui os dados iniciais. O executor transacional mantém seu controle em `iguide_history`. Não o rode sobre uma base existente do iGuide sem planejar a migração.

Em `backend-nest`, copie `.env.example` para `.env`. Configure uma senha local em `POSTGRES_PASSWORD` e a conexão em `DATABASE_URL`, por exemplo `postgresql://iguide:SENHA@127.0.0.1:5432/iguide`. Codifique caracteres reservados da senha na URL. O Compose local inicia apenas o PostgreSQL.

```sh
docker compose up -d --wait
npm ci
npm run build
npm run migrate
npm test
npm start
```

O build emite o contrato Prisma 8 e compila a API. A migração aplica o SQL pendente, assina o banco e confere o esquema. Os testes iniciam uma API temporária na porta 3137. Para produção, configure o Dockerfile com contexto em `backend-nest`, conexão privada ao PostgreSQL, TLS na entrada e uma única instância durante migrações. O servidor responde na porta 3000. Rotas GET em `/api/v1/health`, `/api/v1/stories` e `/api/v1/stories/:id`.

## Verificação

- Em `Front_End`, `CHECK_MEDIA=1 npm test` também decodifica os 13 MP3 com FFmpeg e compara a última legenda com a duração de cada áudio.
- `npx expo install --check` e `npx expo export --platform all` verificam dependências e empacotam JavaScript e mídias.
- Em uma cópia limpa, `npx expo prebuild --no-install` gera projetos Android e iOS. A compilação, assinatura e instalação são etapas adicionais.
- Em cada pasta, `npm audit --omit=dev` consulta os avisos de dependências de produção.
- O mapa usa dados do [OpenStreetMap](https://www.openstreetmap.org/copyright). Licenças de fontes acompanham os arquivos. Confirme os direitos de publicação do acervo municipal e das narrações antes da distribuição.
