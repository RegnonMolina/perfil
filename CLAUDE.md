# perfil - Perfil Comportamental (Perfil Expresso v3.0)

Preferências gerais em `~/.claude/CLAUDE.md` (não repetir aqui). Guia completo de configuração e replicação: `CONFIGURACAO.md`.

## O que é
Sistema white-label de perfil comportamental: 21 perguntas (até 23 com desempates), ~4 min. Devolve Linguagens de Valorização, DISC, Temperamento (derivado do DISC) e Eneagrama (hipótese inicial, nunca veredito). Não é ferramenta de seleção, promoção ou avaliação de desempenho, e não foi validado cientificamente.

## Arquitetura
- Front estático em GitHub Pages (repo `RegnonMolina/perfil`, branch `main`). Este é o sistema real de perfil comportamental (o `13_PERFIL_COMPORTAMENTAL_WEBAPP` é legado).
- Back em Apps Script (`apps-script/Codigo.gs`, ~1.000+ linhas): grava na planilha, gera análise com IA (Claude) e envia e-mails.
- `.clasp.json` na raiz (scriptId, `rootDir: apps-script`). Deploy no deployment fixo pelo workflow `.github/workflows/deploy-apps-script.yml` (ID no próprio arquivo; é o mesmo da URL pública, nunca criar deployment novo).

## Arquivos-chave
- `config.js`: única edição por organização (nome, logo, cores, `urlAppsScript`, bloco `contexto`). `config.bni.js`: exemplo BNI.
- `expresso.js` (roteiro e cálculo) e `instrumento.js` (banco de itens, cálculo v2.1 arquivado): só editar rodando `npm test`.
- `index.html` (questionário), `dashboard.html` (painel), `clima.js`, `menubar.js`, `relogio.js`.
- `arquivo/teste-completo-v2.1.html`: arquivado, não recebe respostas (trava de versão no backend).
- `docs/`: relatórios do instrumento, segurança/LGPD e convite para refazer o teste.
- `assets/favicon/`: ícone padrão das três páginas (globo): `favicon.ico` 16/32/48, `favicon-192.png`, `apple-touch-icon.png` 180 (fundo branco, iOS não aceita transparência), `favicon-512.png` (matriz; regenerar os demais a partir dela) e `favicon-maskable-512.png` (globo a ~62% sobre branco, para o recorte do Android).
- `manifest.webmanifest` (raiz): instalável como app (PWA) no Android (Chrome > Instalar app) e iPhone; ligado em `index.html` e `dashboard.html` com `<meta name="theme-color">`. Nome/ícones do app vêm daqui, não do `config.js`. `faviconUrl` no `config.js` sobrescreve todos os `<link>` de ícone. Mesmo globo para os outros sistemas da organização (Apps Script: `setFaviconUrl` com a URL pública do PNG 192).

## Comandos
- Testes: `npm test` (node --test em `tests/*.test.js`). Rodar antes de publicar qualquer mudança em questionário, cálculo ou backend. CI: `.github/workflows/testes.yml`.
- Push em `main` que toque `apps-script/**`, `.clasp.json` ou `config.js` publica o Apps Script sozinho.

## Regras do projeto
- Perguntas iguais para todas as organizações, de propósito (senão os resultados deixam de ser comparáveis). O que muda por organização é o vocabulário (`contexto` no `config.js`).
- Front e backend precisam estar na mesma versão; divergência grava resposta incompleta em silêncio.
- E-mail (`enviarEmails`, `Codigo.gs`): resultado vai para `dados.email` (a pessoa) e cópia completa para a propriedade `EMAIL_GESTOR`; `email_gestor` do formulário só vale se estiver em `EMAILS_GESTOR_PERMITIDOS` (`liderPermitido`, 2026-11-11: o POST é anônimo e o campo livre transformava a conta do colégio em relé de e-mail). Há teto diário (`LIMITE_EMAILS_DIA`); estourado, a resposta é gravada sem envio. Não foi conferida a validação do campo e-mail no `index.html`.
- Dado comportamental nominal: acesso restrito a `regnon@`/`diretoria@` por padrão. Segredos só em Script Properties, nunca no repo.
- Preservação total no Apps Script (`rules/apps-script-preservacao.md`): nada removido ou renomeado sem pedido. Bug: skill `diagnostico`.
- Personagem do cinema: a IA escolhe no envio (`personagem`, `personagem_obra`, `personagem_motivo`; 3 colunas no fim da aba "Respostas v3"). Aparece no resultado, PDF, e-mail e na ficha do dashboard. Respostas antigas e análise sem IA ficam sem personagem.
- Dashboard: clicar numa linha/card abre a ficha; `paraGestor()` troca "você" pelo primeiro nome nos textos "Quem é/Pontos fortes/A desenvolver" (possessivos seu/sua ficam como estão).
- Dashboard, busca e atalho da planilha (2026-11-18, padrão para todos os sistemas): o campo de busca procura em todos os campos da resposta (nome, e-mail, setor, resultados, textos da análise), sem acento, com todas as palavras e 250 ms de espera (`casaBusca` no `dashboard.html`). O botão "📊 Abrir planilha" da barra lateral só aparece depois da leitura autenticada: o endereço vem do backend em `planilhaUrl` (`urlDaPlanilha`, `Codigo.gs`), nunca fica no repositório (que é público) nem sai na consulta pública de versão. Quem vê: quem tem o `TOKEN_GESTOR` (o dashboard não tem login Google, então não dá para restringir a um e-mail); abrir a planilha continua dependendo da permissão no Drive.
- Count-up dos KPIs (2026-12-02, padrão para todo o ecossistema): `kpi-countup.js` na raiz é CÓPIA da fonte única `Planilha_Mestra/_COMUM_WEBAPPS/kpi-countup.js` (não editar aqui). O `dashboard.html` registra `KpiCountUp.auto('#m-total, #m-setores')` (os dois números-resumo; os quatro cards "mais comum" são texto e ficam de fora). `escreveNum` cede a animação à biblioteca quando ela está presente (a animação própria antiga continua como reserva). Teste: `tests/kpi-countup.test.js`. O `index.html` (questionário/resultado) não tem KPI.
- Count-up rodada 2 (02/12/2026): lib atualizada para a v2. `tests/kpi-countup.test.js` agora também varre todo `.metric-num` (registrado ou texto por decisão) e confere a v2. `tests/kpi-countup-vivo.test.js` abre o `dashboard.html` no Chromium (Playwright; pulado se não instalado) com a resposta do Apps Script SIMULADA e 137 linhas FICTÍCIAS (não é dado real de gestor): #m-total corre 0 até 137 e #m-setores 0 até 9; #m-ling não anima. Observado: por 1-2 quadros (~33 ms) o valor final aparece antes de a lib zerar (a lib espera o IntersectionObserver na primeira exibição).
- Documentação (`CONFIGURACAO.md`, este arquivo) atualizada no mesmo turno em que o código muda.

## Estado
- `SESSION_HANDOFF.md` (18/11/2026): sessão sobre ligar o Claude Code ao Telegram, só orientação, sem mudança de código. Git em `main`, em dia com a origem; `desktop.ini` não rastreados são ruído do Drive.

## Padrão dos sistemas CMS/BNI (2026-11-05)
Antes de criar ou alterar interface, componente, fluxo, login, permissão ou integração deste projeto: invocar a skill `padrao-sistemas-mundo-do-saber`, identificar as regras aplicáveis, reutilizar a implementação de referência e, ao terminar, rodar o checklist dela (`references/checklist-validacao.md`). Fonte oficial única; não copiar o conteúdo para cá. Preservação: sem mudar cor, fonte, posição ou comportamento por gosto, sem redesenhar em correção pontual, escopo limitado ao pedido.
