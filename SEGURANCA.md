# Revisão de segurança e o que mudou

O app já tinha um servidor Express e a chave do Gemini não ia para o navegador. Os problemas
estavam em outros pontos. Abaixo, do mais grave para o menos grave.

## Riscos encontrados na versão original

| # | Risco | Impacto | Correção |
|---|---|---|---|
| 1 | Admin padrão `admin` / `admin123` sempre ativo se o `.env` não definisse outro | Qualquer pessoa entrava no painel e lia todos os prompts coletados | Sem credencial padrão. Senha de 12+ caracteres e `SESSION_SECRET` obrigatórios, senão o painel fica desativado |
| 2 | Login via Supabase aceitava **qualquer** usuário cadastrado no projeto | Se o cadastro estivesse aberto, qualquer um virava admin | Só e-mails listados em `ADMIN_EMAILS` |
| 3 | IP lido do `X-Forwarded-For` enviado pelo cliente | O limite diário era burlado trocando o cabeçalho a cada requisição | `trust proxy` configurável e `req.ip`, com teste confirmando que forjar o cabeçalho não ajuda |
| 4 | Campo `model` livre vindo do navegador | Qualquer um podia chamar o modelo mais caro, ou outro modelo qualquer, com a sua chave | Lista branca de modelos. Pro só com a chave do próprio usuário (ou `ALLOW_PRO_ON_SERVER_KEY`) |
| 5 | Failover em até 3 modelos por requisição, inclusive subindo de preço | Uma requisição podia custar até 3 chamadas | No máximo 2 tentativas, só para modelos mais baratos e só em erros de sobrecarga |
| 6 | `/api/test-prompt` funcionava como proxy aberto do Gemini | Uso gratuito da sua chave como chatbot qualquer | Mesmos limites, validação e teto global do `/enrich` |
| 7 | Sem tamanho máximo de prompt nem de resposta | Prompts enormes geravam custo alto por requisição | Limite de caracteres na entrada, `maxOutputTokens` e timeout |
| 8 | Sessão de admin: um único token global em memória, sem expiração, guardado no `localStorage` | Um XSS roubava a sessão; login de outro admin derrubava o primeiro; reiniciar o servidor deslogava | Cookie `httpOnly` + `SameSite=Strict`, assinado com HMAC e com expiração |
| 9 | Login sem limite de tentativas e comparação de senha sem tempo constante | Força bruta | 5 tentativas a cada 15 min por IP, comparação em tempo constante |
| 10 | Mensagens de erro internas (`error.message`) devolvidas ao cliente | Vazamento de detalhes da infraestrutura | Erros mapeados para mensagens amigáveis; detalhes só no log do servidor |
| 11 | IP real gravado junto com os prompts, apesar do aviso de "coleta anônima" | Problema de LGPD | IP anonimizado com HMAC + sal secreto |
| 12 | Cache usava só o texto do prompt como chave | Usuário recebia resultado gerado com outra persona, tom ou formato | Chave do cache inclui todas as opções e o modelo |
| 13 | Sem cabeçalhos de segurança | Clickjacking, sem CSP | `helmet` com CSP em produção, `frame-ancestors 'none'`, HSTS |
| 14 | Prompt do usuário interpolado direto nas instruções do sistema | Prompt injection mais fácil | Conteúdo do usuário isolado em tags delimitadoras, com instrução explícita para tratá-lo como dado |
| 15 | Fallback para `SUPABASE_ANON_KEY` para gravar e ler submissões | Se as políticas permitissem, a anon key lia os prompts | Leitura e gravação só com service role; `schema.sql` ativa RLS sem políticas públicas |

## Limites de uso (novo)

Aplicados em camadas, com Upstash Redis quando configurado (compartilhado entre instâncias) ou memória local:

1. **Por minuto, por IP**: sempre, inclusive com chave própria (protege o seu servidor).
2. **Por dia, por IP**: só quando a sua chave paga a conta (`DAILY_LIMIT_PER_IP`, padrão 30).
3. **Teto global diário**: soma de todos os usuários na sua chave (`GLOBAL_DAILY_LIMIT`, padrão 1000). Este é o seu limite máximo de gasto por dia.

Respostas vindas do cache e chamadas que falham não consomem a cota.

## Chave própria do usuário (BYOK)

- Botão no topo mostra a cota grátis restante ou "Sua chave".
- A chave é validada com `countTokens` (chamada gratuita) antes de ser salva.
- Por padrão fica no `sessionStorage` (some ao fechar a aba). A pessoa pode marcar "lembrar neste navegador".
- Vai no cabeçalho `X-Gemini-Key` só para o seu backend; o servidor cria um cliente por requisição e não grava nem loga a chave.
- Com chave própria: sem cota diária e modelos Pro liberados.
- Para cortar o custo a zero: `REQUIRE_USER_KEY=true` ou simplesmente não definir `GEMINI_API_KEY`.

Observação: com BYOK, os prompts continuam sendo coletados para o painel (o aviso na tela continua valendo).
Se preferir não coletar nesses casos, dá para ajustar em `recordSubmission`.

## Otimizações

- Bundle inicial caiu de ~842 KB (246 KB gzip) para ~400 KB (123 KB gzip): painel (recharts) e sandbox carregam sob demanda.
- Redis: contadores com pipeline (1 ida em vez de 2 ou 3) e um único destino de armazenamento em vez de gravar em três lugares.
- Gravação do arquivo local deixou de ser síncrona a cada requisição (agora em lote, atômica, com permissão 600).
- Gravação de analytics fora do caminho da resposta (não atrasa o usuário).
- Estáticos com hash cacheados por 1 ano; `index.html` sem cache.
- Histórico local limitado a 50 itens.
- Painel admin busca métricas e submissões em paralelo.

## Ação necessária da sua parte

1. Se a versão antiga já esteve publicada, considere os prompts coletados como potencialmente vistos (o painel abria com `admin`/`admin123`). Troque também qualquer chave que tenha ido para um repositório ou para o AI Studio compartilhado.
2. Defina `SESSION_SECRET`, `ADMIN_USER` e `ADMIN_PASS` (ou `ADMIN_EMAILS`) na hospedagem.
3. Ajuste `TRUST_PROXY` conforme onde o app roda.
4. Se usar Supabase, rode `supabase/schema.sql`.
