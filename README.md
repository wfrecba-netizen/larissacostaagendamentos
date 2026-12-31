# Agendamento online do studio de sobrancelhas

Site de agendamento feito sob medida: a cliente escolhe o serviço, o dia e o
horário, preenche nome/WhatsApp e confirma. O sistema avisa automaticamente
pelo WhatsApp (confirmação, cancelamento) e pode cobrar um sinal via PIX.
Tudo gerenciável por um painel administrativo simples — sem precisar tocar
em código no dia a dia.

**Custo fixo: R$ 0/mês**, usando os planos gratuitos do Vercel (hospedagem),
Supabase (banco de dados) e a cota gratuita da API oficial do WhatsApp. A
única cobrança real é uma taxa por transação do PIX (padrão de mercado,
cobrada só quando entra dinheiro — não é mensalidade).

> ℹ️ O plano gratuito do Supabase pausa o banco automaticamente depois de
> ~1 semana sem nenhum acesso. Para isso nunca acontecer, o projeto tem um
> **cron job no Vercel** (`vercel.json` + `/api/cron/keepalive`) que acessa
> o banco sozinho, 1x por dia, pra sempre — não precisa de ninguém checando
> manualmente. Se algum dia o banco pausar mesmo assim (ex: projeto do
> Vercel ficou fora do ar por muito tempo), é só entrar em
> [supabase.com/dashboard](https://supabase.com/dashboard), abrir o projeto
> e clicar em **Resume project** (leva 1-2 minutos).

## O que já está pronto

- Página pública de agendamento (serviço → adicional opcional → dia/horário → dados → confirmação)
- A cliente informa o horário que quer; o site confirma ou sugere os
  horários livres mais próximos — a agenda do dia nunca fica exposta
- Adicionais opcionais (ex: epilação de buço) oferecidos logo após o
  serviço principal, somando preço e tempo ao agendamento
- Painel admin (`/admin`) protegido por senha, para:
  - ver e confirmar/cancelar agendamentos
  - cadastrar/editar/desativar serviços, adicionais e preços
  - editar horário de funcionamento por dia da semana
  - bloquear dias específicos (férias, folga, feriado)
  - editar nome do negócio, % do sinal, WhatsApp da profissional etc.
- Confirmação e cancelamento automáticos por WhatsApp (API oficial da Meta)
- Cliente pode responder "CONFIRMAR" ou "CANCELAR" no WhatsApp para o
  sistema atualizar o agendamento sozinho
- Espaço pronto para cobrar o sinal via PIX pelo Mercado Pago (opcional —
  funciona sem isso também, só que sem cobrança automática)

## Antes de começar

Este código foi escrito mas **não foi testado rodando**, porque a máquina
usada para gerá-lo não tem Node.js instalado. Antes de publicar para a sua
prima usar de verdade, rode localmente (`npm install` + `npm run dev`,
passo 5 abaixo) e confira se tudo funciona, revisando com calma — é código
novo, então pode haver algum ajuste pontual necessário.

Você vai precisar criar (todas as contas abaixo são gratuitas):

1. Uma conta no **Supabase** (banco de dados) — supabase.com
2. Uma conta no **Vercel** (hospedagem) — vercel.com
3. Uma conta de **desenvolvedor Meta** + WhatsApp Business — developers.facebook.com
4. (Opcional, pode deixar pra depois) Uma conta no **Mercado Pago**

---

## Passo 1 — Criar o banco de dados (Supabase)

1. Crie uma conta em [supabase.com](https://supabase.com) e um novo projeto
   (escolha uma região perto do Brasil, ex: São Paulo/sa-east-1).
2. Dentro do projeto, vá em **SQL Editor** → **New query**.
3. Abra o arquivo [`supabase/schema.sql`](supabase/schema.sql) deste projeto,
   copie todo o conteúdo, cole no editor e clique em **Run**.
   - Isso cria as tabelas, já com 3 serviços de exemplo e horário padrão
     (seg–sáb, 9h–18h) que você vai poder editar pelo painel admin depois.
4. Vá em **Project Settings → API** e copie 2 valores:
   - **Project URL** → vai em `SUPABASE_URL`
   - **service_role key** (clique em "Reveal") → vai em `SUPABASE_SERVICE_ROLE_KEY`
   - ⚠️ a `service_role key` dá acesso total ao banco — nunca a coloque em
     código que vai pro navegador, nem a compartilhe. Aqui ela só é usada
     em arquivos que rodam no servidor.

## Passo 2 — Configurar o projeto localmente

```bash
cd studio-agendamento
cp .env.example .env.local
```

Abra `.env.local` e preencha os valores do Supabase (passo 1). Para
`ADMIN_SESSION_SECRET`, gere um texto aleatório, por exemplo:

```bash
openssl rand -hex 32
```

## Passo 3 — Rodar localmente para testar

Isso precisa do [Node.js](https://nodejs.org) instalado (versão 18 ou mais
recente) na máquina onde você for rodar isso.

```bash
npm install
npm run dev
```

Abra `http://localhost:3000` (agendamento) e `http://localhost:3000/admin`
(painel — veja "Usuários do painel" abaixo para o login). Nessa fase, sem
configurar o WhatsApp/Mercado Pago, o agendamento funciona normalmente — só
não envia mensagem nem gera QR code de PIX (fica registrado nos logs do
terminal que "pularia o envio", o que é esperado).

## Usuários do painel

Diferente da versão anterior (uma senha só), agora cada pessoa tem seu
próprio usuário e senha, guardados com hash (PBKDF2) na tabela
`admin_users` — nunca em texto puro. Para criar ou trocar a senha de um
usuário, me peça (eu gero o hash e aplico no banco), ou rode você mesmo
este SQL no SQL Editor do Supabase, substituindo os valores:

```sql
-- gere salt/hash equivalentes rodando as funções hashPassword/randomSaltHex
-- de lib/auth.ts em qualquer console JS (ex: devtools do navegador)
insert into admin_users (username, password_hash, password_salt) values
  ('novo_usuario', '<hash_gerado>', '<salt_gerado>')
on conflict (username) do update
  set password_hash = excluded.password_hash, password_salt = excluded.password_salt;
```

## Passo 4 — Publicar no Vercel (fica online de graça)

1. Suba este projeto para um repositório no GitHub (pode ser privado).
2. Em [vercel.com](https://vercel.com), clique em **Add New → Project** e
   importe esse repositório.
3. Em **Environment Variables**, cole todas as variáveis do seu `.env.local`
   (as mesmas chaves, sem o arquivo em si).
4. Clique em **Deploy**. Em ~1 minuto você tem uma URL pública, por exemplo
   `https://studio-sobrancelhas.vercel.app` — pode trocar esse nome nas
   configurações do projeto no Vercel.
5. (Opcional) Se sua prima já tiver um domínio próprio (ex: `.com.br`), dá
   pra apontar ele pro Vercel de graça em **Project → Settings → Domains**.

A partir daqui, toda vez que você alterar o código e enviar pro GitHub, o
Vercel publica a nova versão automaticamente.

## Passo 5 — Configurar o WhatsApp (API oficial da Meta)

Esse é o passo com mais burocracia, mas garante que não há risco de o
número da sua prima ser bloqueado (diferente de automações "não oficiais").

1. Crie uma conta em [developers.facebook.com](https://developers.facebook.com)
   usando um Facebook (pode ser o dela).
2. Crie um **App** do tipo "Negócios" (Business).
3. Dentro do app, adicione o produto **WhatsApp**.
4. Na aba **Primeiros passos / Começar**, a Meta te dá um número de teste
   gratuito para experimentar. Quando quiser usar o número de WhatsApp real
   dela, siga o fluxo de **Adicionar número de telefone** (precisa verificar
   o número por SMS/chamada — não pode ser um número que já tenha WhatsApp
   pessoal/Business App comum nele, ele passa a ser só API).
5. Em **WhatsApp → Configuração da API**, copie:
   - **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`
   - **Token de acesso temporário** (ou gere um permanente em
     **System Users**, dura mais) → `WHATSAPP_ACCESS_TOKEN`
6. Em **WhatsApp → Configuração → Webhooks**, configure:
   - **URL de callback**: `https://SEU-SITE.vercel.app/api/whatsapp/webhook`
   - **Token de verificação**: o mesmo valor que você colocou em
     `WHATSAPP_VERIFY_TOKEN`
   - Inscreva-se no campo **messages**.
7. Crie os **templates de mensagem** (Meta → WhatsApp Manager → Modelos de
   mensagem). Eles precisam ser aprovados pela Meta (geralmente minutos a
   poucas horas) antes de funcionar. Crie estes 4, com esses nomes exatos
   (os `{{1}}`, `{{2}}`... são preenchidos automaticamente pelo sistema):

   - **`whatsapp_confirmacao_cliente`** (categoria: Utilidade)
     > Olá {{1}}! Recebemos seu agendamento de *{{2}}* para o dia {{3}} às
     > {{4}}. Sinal: {{5}}. Responda CONFIRMAR para garantir seu horário.

   - **`whatsapp_novo_agendamento_dona`** (categoria: Utilidade)
     > Novo agendamento: {{1}} marcou *{{2}}* para {{3}} às {{4}}.

   - **`whatsapp_agendamento_confirmado`** (categoria: Utilidade)
     > {{1}}, seu horário de *{{2}}* no dia {{3}} às {{4}} está confirmado!
     > Te esperamos 💛

   - **`whatsapp_agendamento_cancelado`** (categoria: Utilidade)
     > {{1}}, seu agendamento de *{{2}}* no dia {{3}} às {{4}} foi
     > cancelado. Quer reagendar? Acesse o link de agendamento novamente.

8. Volte no Vercel e atualize as variáveis de ambiente com os valores do
   WhatsApp, depois clique em **Redeploy**.

**Sobre o custo:** a Meta dá uma cota de conversas gratuitas por mês
(hoje, em geral, suficiente para o volume de uma clínica pequena/média —
a Meta divulga os números atualizados em
[developers.facebook.com/docs/whatsapp/pricing](https://developers.facebook.com/docs/whatsapp/pricing)).
Só começa a cobrar se ultrapassar essa cota.

## Passo 6 — Cobrança do sinal via PIX (opcional, pode fazer depois)

Sem configurar isso, o agendamento funciona normalmente e o sistema avisa
a cliente do valor do sinal pelo WhatsApp — a profissional manda a chave
PIX manualmente e confirma o pagamento por fora. Quando quiser automatizar:

1. Crie uma conta em [mercadopago.com.br](https://mercadopago.com.br) (CPF
   ou CNPJ da sua prima).
2. Vá em **Seu negócio → Configurações → Credenciais de produção** e copie
   o **Access Token**.
3. Coloque em `MERCADOPAGO_ACCESS_TOKEN` no Vercel e faça o redeploy.
4. A partir daí, cada agendamento com sinal gera automaticamente um QR
   code de PIX na tela de confirmação.

**Sobre o custo:** o Mercado Pago não cobra mensalidade para isso — só uma
taxa por transação recebida (variável, consulte as taxas atuais no site
deles), que é descontada do valor recebido. É o modelo padrão de qualquer
maquininha/gateway de pagamento do mercado.

> O webhook de confirmação automática de pagamento (marcar o sinal como
> "pago" sozinho, sem a profissional precisar checar) não está incluído
> nesta primeira versão — hoje ela confirma o agendamento manualmente pelo
> painel depois de ver o PIX cair. Se quiser automatizar isso depois, é
> um próximo passo natural.

## Como ela customiza o dia a dia (sem programar)

Tudo isso é feito direto no painel `/admin`, com a senha dela:

- **Serviços e preços** → aba "Serviços"
- **Horário de funcionamento, folgas, férias** → aba "Horários"
- **Nome do negócio, % do sinal, WhatsApp dela, Instagram** → aba "Configurações"
- **Ver, confirmar, cancelar agendamentos** → aba inicial "Agendamentos"

## Se você (quem está lendo isso) quiser mudar o visual/código depois

- Cores: `tailwind.config.js` (paleta `brand`) e `app/globals.css`
- Textos da página pública: `components/BookingWizard.tsx`
- Regras de horário/disponibilidade: `lib/availability.ts`
- Mensagens de WhatsApp: `lib/whatsapp.ts` e os templates no Meta Business Manager
- Estrutura do banco: `supabase/schema.sql`

## Estrutura do projeto

```
app/
  page.tsx                      página pública de agendamento
  admin/(auth)/login            tela de login do painel
  admin/(dashboard)/            painel: agendamentos, serviços, horários, config
  api/agendamentos              criar/listar/atualizar agendamentos
  api/disponibilidade           calcula horários livres
  api/servicos                  lista pública de serviços
  api/whatsapp/webhook          recebe mensagens e confirma via WhatsApp
  api/admin/*                   rotas usadas só pelo painel
lib/
  availability.ts                lógica de horários livres
  whatsapp.ts                    envio de mensagens via Meta Cloud API
  mercadopago.ts                 geração de cobrança PIX
  auth.ts, requireAdmin.ts       login do painel
supabase/schema.sql               schema completo do banco
```
