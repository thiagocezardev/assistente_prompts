# Assistente de Prompt

Transforma prompts simples em instruções robustas usando o Gemini.

## Arquitetura

```
Navegador (React)  ──/api──▶  Servidor Express (server/)  ──▶  Gemini API
                                 │  validação (zod), limites, cache
                                 └─▶ Upstash Redis / Supabase / arquivo local
```

- Todas as chaves (Gemini, Supabase, Upstash, admin) ficam só no servidor.
- O usuário pode trazer a própria chave do Gemini (BYOK). Ela fica no navegador dele e vai no
  cabeçalho `X-Gemini-Key` apenas para o nosso backend; o servidor usa e descarta, sem gravar nem logar.
- Com BYOK não há cota diária e os modelos Pro ficam liberados. Sem BYOK, vale a cota gratuita.

| Arquivo | Função |
|---|---|
| `server.ts` | Entrada: headers de segurança (helmet/CSP), checagem de origem, limite de corpo, estáticos |
| `server/config.ts` | Todas as variáveis de ambiente, com padrões seguros |
| `server/routes.ts` | Rotas `/api/*` |
| `server/gemini.ts` | Chamadas à IA, failover só para modelos mais baratos, timeout, erros amigáveis |
| `server/storage.ts` | Rate limit, cache, submissões (Supabase > Redis > arquivo) |
| `server/auth.ts` | Sessão de admin em cookie httpOnly assinado |
| `server/schemas.ts` | Validação de entrada |
| `src/lib/api.ts` | Cliente HTTP do frontend e armazenamento da chave do usuário |

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha o que for usar
npm run dev                  # http://localhost:3000
```

Em desenvolvimento, se `SESSION_SECRET` não for definido, um aleatório é gerado a cada execução.

## Produção

```bash
npm run build
npm start
```

Checklist antes de publicar:

1. `SESSION_SECRET` com 32+ caracteres (`openssl rand -hex 32`).
2. `ADMIN_USER` + `ADMIN_PASS` (12+ caracteres) ou `ADMIN_EMAILS` com Supabase.
3. `TRUST_PROXY` correto para a hospedagem (1 atrás de um proxy; `false` se exposto direto).
4. Upstash configurado se houver mais de uma instância (senão cada instância tem seu próprio limite).
5. Se usar Supabase, rode `supabase/schema.sql` (ativa RLS).
6. Revogue e gere de novo qualquer chave que já tenha sido usada na versão antiga.

## Endpoints

## Hospedagem segura

A publicação recomendada separa a interface estática da API e evita qualquer segredo no navegador:

1. **Frontend estático:** hospede os arquivos em um CDN/hosting estático. O navegador recebe somente a chave pública do Supabase para iniciar magic link ou Google Provider; ela não autoriza acesso direto aos dados.
2. **MFA obrigatório:** após o primeiro login, exija um segundo fator TOTP por aplicativo autenticador antes de liberar recursos protegidos.
3. **Sessão curta:** use TTL curto e rotação controlada. O frontend envia o JWT, e o backend valida assinatura, emissor, audiência, expiração e identidade.
4. **Backend e banco:** use o Supabase por transaction pool, com uma role exclusiva do projeto, acesso mínimo às tabelas necessárias e sem bypass de RLS. As políticas devem restringir leitura e alteração aos dados do próprio usuário.
5. **Sem service token:** não use `service_role` ou equivalente no frontend, no repositório ou no fluxo normal da aplicação.
6. **Secrets na nuvem:** mantenha variáveis somente no Secret Manager. Cada projeto deve ter uma conta de serviço própria, com leitura apenas dos seus secrets; faça rotação semanal e nunca imprima credenciais nos logs.
7. **Borda:** restrinja CORS a origens conhecidas, aplique rate limiting por IP/usuário/rota e proteção de geolocalização na borda ou WAF.

Antes de produção, valide RLS, MFA, rotação de secrets, CORS e rate limiting com testes automatizados e revisão de segurança.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/config` | Cota restante e se a chave do servidor está disponível |
| POST | `/api/key/validate` | Valida a chave do usuário (chamada gratuita `countTokens`) |
| POST | `/api/enrich` | Enriquece o prompt |
| POST | `/api/test-prompt` | Executa um prompt no sandbox |
| POST | `/api/admin/login` · `/api/admin/logout` | Sessão de admin |
| GET | `/api/admin/me` · `/api/admin/stats` · `/api/admin/submissions` | Painel |
