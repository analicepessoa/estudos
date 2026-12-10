# Handoff

## 1984 — narração da Semana 5, 10/12/2026

- Três WAVs fornecidos pela professora foram reunidos em um MP3 contínuo de 589,6 segundos, preservando o ritmo da gravação e os arquivos originais. As junções seguem a narrativa; o alinhamento encontrou 1.138 de 1.218 palavras totais (93,4%). As 46 palavras do End of Chapter não constam na gravação e seguem no texto. O leitor usa pausa, retomada, avanço e parada com destaque aproximado da frase; dicionário e progresso preservados.
- As semanas 1–5 têm narração gravada; a Semana 6 continua com a voz do aparelho até receber o áudio. Cache previsto ap-english-v152; áudio sob demanda requer conexão.
- Testes de conteúdo e navegação das seis semanas passaram, incluindo pausa, retomada, busca nas duas junções, frase destacada e dicionário da Semana 5; biblioteca de férias validada no navegador móvel com dados fictícios.

## 1984 — áudio da Semana 4 e destaque por frase, 10/12/2026

- Três WAVs fornecidos pela professora foram unidos em um MP3 contínuo de 525,4 segundos, preservando o ritmo mais lento e os originais. As duas junções seguem a narrativa. Os tempos por reconhecimento local alinharam 1.123 de 1.186 palavras totais (94,7%); o End of Chapter com 40 palavras não está na gravação e permanece no texto.
- Semanas 1–4 usam destaque da frase em andamento, agrupando os tempos das palavras já existentes; dicionário clicável, pausa, retomada, avanço e parada preservados. Marcação aproximada, sem realçar trechos sem correspondência. Semana 5 e 6 continuam com voz do aparelho.
- Arquivos de tempo são incluídos no cache; áudio contínuo é reproduzido sob demanda e requer conexão. Cache previsto ap-english-v151.
- Testados navegador móvel e sequência completa das seis semanas, incluindo reprodução, parada, troca de posição, manutenção do destaque na mesma frase, junções do áudio, dicionário em frase destacada e progresso. Integração preserva Ask Kookie v20261203.4; testes do handler passaram, enquanto o teste do vídeo real foi pulado por não haver MP4 de teste no checkout.

## 1984 — narração da Semana 3, 03/12/2026

- Três WAVs fornecidos pela professora unidos em um MP3 contínuo de 473,6 segundos; arquivos originais preservados. As palavras foram alinhadas por reconhecimento local, com 1.217 de 1.270 palavras totais correspondentes (95,8%); os 50 termos do End of Chapter não constam na gravação e seguem disponíveis no texto.
- Pontos próximos às duas junções foram conferidos na sequência da história; o leitor mantém controle nativo de pausa, retomada e avanço, botão Parar e destaque aproximado sincronizado. Semanas 1 e 2 preservadas; 4–6 continuam com voz do aparelho. Cache previsto: ap-english-v149.

## 1984 — narração contínua e acompanhamento do texto, 03/12/2026

- As gravações originais fornecidas para as semanas 1 e 2 são unidas em um MP3 por semana; o player nativo permite pausar, retomar e avançar, com botão Parar. Os WAVs originais permanecem na pasta de livros. As faixas são carregadas sob demanda e precisam de conexão.
- Palavras da abertura e da história são realçadas conforme tempos aproximados obtidos por reconhecimento local e alinhados ao texto; 96,4% das palavras completas da semana 1 e 94,1% da semana 2 tiveram correspondência automática. Trechos sem correspondência não recebem destaque. O dicionário clicável é preservado. Áudios com voz do aparelho das semanas 3–6 continuam com seus controles anteriores, sem destaque sincronizado.
- `scripts/prepare-1984-narration.py` documenta a conversão e o alinhamento com faster-whisper local; os arquivos de tempo são versionados e fazem parte do cache. Cache previsto: ap-english-v148. As gravações fornecidas não incluem o End of Chapter das semanas 1 e 2, que permanece no texto.

## 1984 — narração e controles, 03/12/2026

- Semana 1 usa as duas gravações fornecidas, convertidas de WAV para MP3 mono 64 kbps; originais mantidos na pasta de livros. Reprodução nativa oferece pausa, retomada, avanço e troca automática entre partes, com controles fixos na leitura. Áudio sob demanda requer conexão.
- Verificação por transcrição local identificou sequência contínua entre partes. As gravações vão até a última frase da história e não incluem as quatro frases de End of Chapter; leitor informa que encerramento está no texto.
- Outras semanas mantêm voz do aparelho com botões de pausar, continuar e parar. Saída da leitura interrompe áudio. Cache previsto ap-english-v147; testes de navegador com usuário fictício, sem escrita na produção.

## 1984 completo — 03/12/2026

- Semanas 5 e 6 integradas à leitura contínua de férias, com desbloqueio sequencial, ilustrações e dicionário offline ampliado. Semana 6 inclui ordenação, reflexão final por escolha e mensagem de conclusão do livro; escrita continua opcional.
- Ambas as leituras permanecem até 21/01/2027 inclusive. Cache previsto ap-english-v146; recursos antigos e progresso preservados.
- Testes de conteúdo/dicionário e fluxo de seis semanas aprovados; navegador verificou biblioteca conjunta, dicionário de A Metamorfose, prazo e layout móvel com dados fictícios.

## Leituras de férias — 03/12/2026

- Trabalhando em worktree isolada baseada no portal público 1cc8c3c. Os pacotes originais permanecem na pasta de livros do checkout principal.
- Semana 4 de 1984 e ilustrações copiadas; adicionadas alternativas can/can't ausentes em quatro questões. A imagem da revelação foi posicionada no trecho 162.
- Prazo de ambos livros alterado para 21/01/2027 inclusive e primeira integração das duas bibliotecas iniciada.
- Biblioteca exibe ambos livros e convite para férias; dicionário clicável em A Metamorfose usa o dicionário offline expandido que cobre as seis semanas e a semana 4 de 1984.
- Cache v145 e URLs versionadas; semanas 5–6 de 1984 aguardam envio dos pacotes. Testes de conteúdo e fluxo de quatro semanas aprovados; navegador com portal completo validou biblioteca conjunta, dicionário, layout móvel e término após 21/01/2027, sem usar contas reais.

## 2026-10-21 — Sincronização de progresso

- O fluxo agora limita cada tentativa completa de envio, interrompe requisições pendentes e mantém a cópia local em caso de resultado desconhecido.
- A gravação usa upsert por identificador do aluno e não limpa uma cópia pendente que tenha mudado durante o envio.
- A próxima validação é no aparelho afetado: abrir o portal atualizado, tocar em enviar e confirmar o estado “Salvo”.


## 1984 — semanas 1–3, integração em 2026-10-22

- Leitor isolado em assets/reading/reader-1984.js e .css; pacotes estruturados em livros/1984/app/.
- História contínua antes das atividades; compreensão, vocabulário, gramática, reflexões por escolha;
  speaking/writing opcionais. Semana 3 inclui ordenação dos acontecimentos.
- Continuação exige concluir a semana anterior; marcadores reading__1984_wN_* não reutilizam
  os marcadores de A Metamorfose. Preserva progresso antigo; retomada por conta/semana e XP sem duplicação.
- Dicionário offline cobre todas as palavras da abertura, narrativa e encerramento das três semanas;
  diálogo acessível preserva posição/foco. Ilustrações comprimidas em WebP, mantendo os originais.
- Biblioteca/home mostram 1984; prazo de seis semanas: 21/10 até 01/12/2026 inclusive.
  Semanas 4–6 ainda não fornecidas. Painel identifica o progresso do novo livro.
- Avisos antigos substituídos por reconhecimento somente nas turmas confirmadas pela professora;
  exceção manual serve apenas ao reconhecimento e não altera progresso individual.
- Consulta externa dos concluintes recusada com HTTP 401; nenhuma permissão alterada, nenhuma
  nova tentativa. Lista confirmada pelos prints e pela professora; não há leitura de colegas no cliente.
- Testes: 3 testes de conteúdo/sintaxe aprovados; fluxo no Chrome com dados fictícios cobriu as três
  semanas, bloqueios, erros/acertos, ordenação, retomada, XP único, troca de conta, prévia sem escritas,
  reconhecimento por turma, dicionário offline e largura mobile. Smoke no portal completo aprovado.
- Publicação selecionada a partir do HEAD; pendências anteriores de autenticação, sincronização,
  relatórios e Body Parts preservadas fora desta alteração. Cache da leitura: ap-english-v129.
- Nenhum teste escreveu no Supabase ou em planilha real. Sincronização remota depende do fluxo
  existente do portal; testes desta entrega não comprovam gravação real no backend.

## 1984 — áudio, respostas e escrita opcional, 2026-10-22

- O capítulo agora pode ser ouvido em inglês pela voz disponível no aparelho; há controle para parar a leitura.
- Cada alternativa fica bloqueada ao ser escolhida. Quick Check e Language Check exigem mais de metade das
  respostas corretas; com 50% ou menos, o aluno revisa o capítulo e inicia uma nova tentativa da etapa.
- A missão final inclui um campo opcional para pensamentos, salvo apenas neste aparelho. Cache previsto: ap-english-v130.

## 1984 — pensamentos finais no relatório, 2026-10-22

- Ao concluir a semana, o texto de pensamentos finais e conclusão entra no histórico de atividades do aluno
  e é sincronizado com o progresso; o painel da professora mostra o texto completo ao abrir o relatório do aluno.
- A atividade sem texto continua registrando apenas a conclusão do capítulo. Cache previsto: ap-english-v131.

## 1984 — chamada da capa, 2026-10-22

- A capa agora apresenta a cidade vigiada, as perguntas perigosas de Winston e convida o aluno a pensar diferente.
  Cache previsto: ap-english-v132.

## 1984 — atualização da chamada para aplicativos já instalados, 2026-10-22

- O CSS e o JavaScript do leitor agora usam URL versionada `v=133`, impedindo que uma cópia antiga do arquivo
  esconda a nova chamada da capa após a atualização do portal. Cache previsto: ap-english-v133.
