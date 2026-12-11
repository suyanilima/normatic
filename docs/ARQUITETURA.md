# Arquitetura e Guia de Entrega — Normatic (TRE-AC)

Este documento resume a estrutura técnica do **Normatic** para facilitar a manutenção, evolução e operação pela equipe de TI do TRE-AC.

---

## 1. Visão Geral

O Normatic é uma plataforma web **100% unificada em página única (`index.html`)**, construída em **HTML5, CSS3 e JavaScript puro (sem frameworks ou build de transpilação obrigatórios)**, integrada a:

- **Supabase** (PostgreSQL com Row Level Security, Autenticação com e-mail/senha, MFA TOTP com exigência `AAL2`, auditoria de acessos e Supabase Realtime).
- **Vercel** (hospedagem estática em `dist/site` + Serverless Functions em `api/` para geração assistida de atas via Gemini e envio de lembretes por e-mail).

---

## 2. Mapa de Pastas e Módulos

```text
├── index.html                  # Entrada principal única (todos os módulos nativos, sem iframe)
├── api/                        # Funções serverless (Vercel): IA de atas e cron de e-mails
├── assets/                     # Logotipo e ícones SVG locais
├── css/
│   ├── unificada.css           # Design system principal (cabeçalhos, abas underline, tabelas, Kanban, modais)
│   ├── dashboard-unificado.css # Cards executivos e gráficos SVG do Dashboard
│   ├── calendarios.css         # Agenda (Dia / Semana / Mês + mini calendário lateral)
│   ├── auditoria.css           # Acompanhamento de Auditoria
│   ├── inventario.css          # Inventário de Sistemas e Soluções de Software
│   ├── cloud.css               # Login, MFA (relógio TOTP + 6 caixas OTP) e tela de carregamento
│   └── *.css                   # Estilos base, formulários, reuniões, documentos e relatórios
├── js/
│   ├── plataforma/             # Núcleo da plataforma: navegação (app.js), dashboard, auditoria, inventário, busca/notificações (controle.js) e boot
│   ├── farol/                  # Módulos de Projetos (com tela dedicada), Tarefas, Agenda e Responsáveis
│   ├── documentos/             # Módulo de Normativos (listagem, quadro, cadastro, edição, renovação, resumo, exclusão)
│   ├── reunioes/               # Gestão de Reuniões, Unidades demandantes e listagem de Atas
│   ├── minutas/                # Editor, formatação, histórico, exportação e IA de Atas
│   ├── relatorios/             # Exportação de relatórios (PDF, Word e Excel/CSV)
│   ├── shared/                 # Utilitários compartilhados (validações, datas, setores, servidores, histórico de mudanças, drag & drop Kanban, modais)
│   └── cloud/                  # Adaptador Supabase (repository.js, access.js, mfa.js, config.js)
├── supabase/migrations/        # Migrações SQL versionadas (aplicadas em ordem cronológica)
├── tests/                      # 14 suítes automatizadas (DOM, segurança, regras, SQL/PostgreSQL local, MFA, e-mail, IA)
├── tools/                      # Scripts de servidor local, build de site, build portátil e empacotamento ZIP
└── docs/                       # Documentação técnica (ARQUITETURA.md, SUPABASE.md, MFA.md, EMAIL.md, VERCEL.md)
```

---

## 3. Fluxo de Dados, Segurança e Tempo Real

1. **Autenticação e MFA (`js/cloud/access.js`, `js/cloud/mfa.js`):**
   - Ao abrir `index.html`, o sistema bloqueia a interface (`cloud-locked`) até validar sessão Supabase + fator TOTP (`AAL2`) + pertencimento à tabela `public.normatic_membros`.
   - Controle de inatividade automática (4 horas) e renovação diária do desafio MFA.
2. **Controle de Acesso (`admin`, `editor`, `viewer`):**
   - Aplicado tanto no banco (**RLS + RPCs no Supabase**) quanto na interface (usuários `viewer` não veem botões de criação, edição ou exclusão).
3. **Persistência e Sincronização em Tempo Real (`js/cloud/repository.js`):**
   - As 8 coleções principais (`documentos`, `unidades`, `reunioes`, `atas`, `projetos`, `responsaveis`, `tarefas`, `compromissos`) usam controle otimista de concorrência via `public.normatic_revision`.
   - Auditorias, Inventário de Software, Servidores e Histórico de Mudanças possuem tabelas relacionais dedicadas.
   - **Sincronização automática:** combina **Supabase Realtime** (`supabase/migrations/202612100011_realtime.sql`) com verificação leve da revisão a cada 15s (quando a aba está visível) e ao retornar para a aba, sem interromper quem estiver preenchendo formulários ou modais.

---

## 4. Comandos Principais

| Comando | O que faz |
| --- | --- |
| `npm start` | Sobe servidor local de desenvolvimento (`tools/serve.cjs`) |
| `npm test` | Executa o build portátil + **todas as 14 suítes automatizadas** (incluindo PostgreSQL local em memória via PGlite) |
| `npm run build:site` | Gera o pacote pronto para deploy na Vercel em `dist/site` |
| `npm run build` | Gera versões HTML portáteis com recursos embutidos em `dist/` |
| `.\tools\empacotar.ps1` | Gera backup completo do projeto em `.zip` dentro de `dist/entregas/` |

---

## 5. Migrações e Deploy

1. **Banco de Dados (Supabase):** execute em ordem os arquivos de `supabase/migrations/` (de `202611130001_equipe.sql` até `202612100011_realtime.sql`). Detalhes em [SUPABASE.md](SUPABASE.md) e [MFA.md](MFA.md).
2. **Hospedagem (Vercel):** configure o comando de build como `npm run build:site` e diretório de saída `dist/site`. Detalhes em [VERCEL.md](VERCEL.md) e [EMAIL.md](EMAIL.md).
3. **Variáveis de ambiente principais na Vercel:**
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (para rotinas de servidor/e-mail)
   - `GEMINI_API_KEY` (para geração assistida de atas)
   - `SMTP_*` / `RESEND_*` conforme [EMAIL.md](EMAIL.md)
