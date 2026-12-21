/**
 * ============================================================
 *  BARRA SUPERIOR  —  navegação entre os sistemas da organização
 * ============================================================
 *
 * Porta para estas páginas a mesma barra de menu que os web apps
 * do Apps Script já usam no topo (a ".menubar" do ROI BNI, herdada
 * do Hub CMS + BNI). Mesmas medidas, mesmo comportamento: clique
 * abre, passar o mouse troca entre menus já abertos, clique fora
 * ou Esc fecha; setas do teclado percorrem os itens.
 *
 * Padrão visual v2: a barra é SEMPRE escura (52 px) e usa só os
 * tokens --bar* de tokens-v2.css. Cada var() leva o valor v2 como
 * reserva, então o arquivo também funciona colado sozinho (por exemplo
 * num web app do Apps Script) ou numa página que não carrega os tokens. Os ícones são do sprite embutido na página
 * (símbolos "i-..."); o alternador de tema vem de tema.js.
 *
 * Arquivo único, sem dependência externa, igual a clima.js e
 * relogio.js.
 *
 * ⚠️ NASCE DESLIGADA, DE PROPÓSITO.
 * Este repositório é white-label: outras escolas o clonam. Os links
 * dos sistemas internos do CMS não podem vir embutidos no código —
 * eles ficam no config.js de cada organização. Sem o bloco "menubar"
 * lá, nenhuma barra é montada e a página fica exatamente como era.
 *
 * Configuração em config.js:
 *
 *   window.CONFIG_ESCOLA = {
 *     menubar: {
 *       exibir: true,
 *       titulo: "Sistema CMS + BNI",
 *       logoUrl: "https://.../logo.png",   // "" esconde a imagem
 *       grupos: [
 *         { nome: "CMS", itens: [
 *             // icone: nome de símbolo do sprite ("i-moeda"); texto livre
 *             // (emoji) ainda funciona, para configurações antigas.
 *             { nome: "Cobranças", icone: "i-moeda", url: "https://..." }
 *         ]}
 *       ]
 *     }
 *   };
 *
 * A página pode marcar em qual sistema o visitante está, para o item
 * aparecer como "(atual)" e sem link:
 *
 *   <script>window.MENUBAR_ATUAL = "Perfil Comportamental";</script>
 */
(function () {
  "use strict";

  var cfg = (window.CONFIG_ESCOLA || {}).menubar || {};
  var ALTURA = 52;

  var CSS =
    "#cms-menubar{position:fixed;top:0;left:0;right:0;z-index:300;" +
    "display:flex;align-items:center;gap:4px;height:" + ALTURA + "px;padding:0 14px;" +
    "background:var(--bar,#1c1f22);border-bottom:1px solid var(--bar-line,#343a3f);color:var(--bar-ink,#edf0ee);" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "font-family:var(--fonte,'Google Sans','Segoe UI',system-ui,sans-serif);box-sizing:border-box}" +
    "#cms-menubar *{box-sizing:border-box}" +
    "#cms-menubar svg.i{width:16px;height:16px}" +
    "#cms-menubar :focus-visible{outline:2px solid var(--bar-accent,#10b26c);outline-offset:2px}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css

    "#cms-menubar .mb-brand{display:flex;align-items:center;gap:10px;padding-right:14px;" +
    "margin-right:6px;border-right:1px solid var(--bar-line,#343a3f)}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    // Logo oficial é colorido: placa branca FIXA nos dois temas (a barra é escura sempre; --surface escurece e some).
    "#cms-menubar .mb-brand img{height:30px;width:auto;display:block;background:#ffffff;" + // hex-ok: placa do logo, igual ao PDF
    "border-radius:var(--raio-sm,6px);padding:2px 6px}" +
    "#cms-menubar .mb-brand .mb-titulo{font-weight:700;" +
    "font-size:15px;white-space:nowrap}" +

    "#cms-menubar .mb-menus{display:flex;align-items:center;gap:2px;position:relative}" +
    "#cms-menubar .mb-menu{position:relative}" +
    "#cms-menubar .mb-btn{display:flex;align-items:center;gap:6px;border:none;background:transparent;" +
    "color:var(--bar-ink,#edf0ee);padding:8px 12px;border-radius:var(--raio-sm,6px);cursor:pointer;font-family:inherit;" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "font-size:13.5px;font-weight:500;white-space:nowrap;flex:0 0 auto;min-height:36px}" +
    "#cms-menubar .mb-btn:hover,#cms-menubar .mb-menu.aberto .mb-btn{background:var(--bar-hover,#2b3035)}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar .mb-btn .mb-chev{opacity:.7;transition:transform var(--dur-rapida,120ms) var(--ease,cubic-bezier(.22,1,.36,1))}" +
    "#cms-menubar .mb-menu.aberto .mb-btn .mb-chev{transform:rotate(180deg)}" +

    // Painel suspenso: borda de 1 px e sombra (sem faixa colorida no topo).
    "#cms-menubar .mb-dropdown{display:none;position:absolute;top:calc(100% + 6px);left:0;" +
    "min-width:260px;max-width:calc(100vw - 24px);background:var(--surface,#ffffff);border:1px solid var(--line,#d3d9d6);" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "border-radius:var(--raio,8px);box-shadow:var(--sombra-dialogo,0 18px 40px -16px rgba(0,0,0,.45));padding:6px;z-index:30}" +
    "#cms-menubar .mb-menu.aberto .mb-dropdown{display:block}" +

    "#cms-menubar .mb-item{display:flex;align-items:center;gap:10px;padding:9px 12px;min-height:36px;" +
    "border-radius:var(--raio-sm,6px);border:none;background:transparent;width:100%;text-align:left;" +
    "color:var(--ink,#1c1f22);text-decoration:none;font-size:13.5px;font-weight:400;cursor:pointer}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar a.mb-item:hover{background:var(--accent-soft,#dceae7)}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar .mb-dropdown :focus-visible{outline-color:var(--accent-strong,#0b7a4b)}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar .mb-item.mb-atual{color:var(--ink-3,#586763);cursor:default}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar .mb-dropdown .mb-icone{display:inline-flex;width:16px;justify-content:center;color:var(--accent-strong,#0b7a4b)}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css

    "#cms-menubar .mb-right{margin-left:auto;display:flex;align-items:center;gap:14px}" +

    // Alternador de tema (ícone sol, lua ou ajuste para o automático).
    "#cms-menubar .mb-tema{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;" +
    "border:none;background:transparent;color:var(--bar-ink,#edf0ee);border-radius:var(--raio-sm,6px);cursor:pointer}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar .mb-tema:hover{background:var(--bar-hover,#2b3035)}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css

    // ── Clima e relógio dentro da barra ──
    // Os dois cards se montam sozinhos no #clima-topo (clima.js e
    // relogio.js); a barra hospeda esse ponto de montagem e só ajusta a
    // aparência: sem as pílulas do corpo da página, no tom da barra.
    "#cms-menubar #clima-topo{display:flex;align-items:center;gap:10px;" +
    "max-width:none;margin:0;flex-wrap:nowrap}" +
    "#cms-menubar #weather-card{margin:0;padding:0;background:transparent;color:var(--bar-ink,#edf0ee);" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "gap:7px;font-size:13px;border-radius:0}" +
    "#cms-menubar #weather-card .wc-temp{font-size:13px}" +
    "#cms-menubar #weather-card .wc-local{font-size:13px;color:var(--bar-ink-2,#a9b1ae);opacity:1}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar #weather-card .wc-config{background:var(--bar-hover,#2b3035);color:var(--bar-ink,#edf0ee);font-size:13px}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar #flip-clock{margin:0;padding:0;background:transparent;color:var(--bar-ink,#edf0ee);gap:9px}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "#cms-menubar #flip-clock .fc-digito{width:16px;height:24px;font-size:16px;line-height:24px}" +
    "#cms-menubar #flip-clock .fc-baixo span,#cms-menubar #flip-clock .fc-aba-baixo span" +
    "{margin-top:-12px}" +
    "#cms-menubar #flip-clock .fc-sep{font-size:13px}" +
    "#cms-menubar #flip-clock .fc-dia,#cms-menubar #flip-clock .fc-data" +
    "{font-size:13px;color:var(--bar-ink-2,#a9b1ae);opacity:1}" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    // Em tela larga ficam relógio e clima; só em celular estreito (abaixo de 440 px) somem.
    "@media (max-width:1000px){#cms-menubar #flip-clock .fc-info{display:none}}" +
    "@media (max-width:440px){#cms-menubar #clima-topo{display:none}}" +
    "#cms-menubar .mb-quem{font-size:13px;color:var(--bar-ink-2,#a9b1ae);white-space:nowrap;display:flex;" + // hex-ok: fallback v2 quando a página não carrega tokens-v2.css
    "align-items:center;gap:7px}" +
    "#cms-menubar .mb-avatar{width:20px;height:20px;border-radius:50%;object-fit:cover;" +
    "display:block;flex:0 0 auto}" +

    "@media (max-width:760px){#cms-menubar .mb-brand .mb-titulo{display:none}" +
    "#cms-menubar .mb-quem{display:none}" +
    "#cms-menubar{padding:0 8px}#cms-menubar .mb-brand{padding-right:8px;margin-right:2px}" +
    "#cms-menubar .mb-btn{padding:8px 9px}" +
    // Painel ocupa a largura da tela menos 24 px, para nunca gerar rolagem lateral.
    "#cms-menubar .mb-menu{position:static}" +
    "#cms-menubar .mb-dropdown{position:fixed;left:12px;right:12px;top:" + (ALTURA + 4) + "px;min-width:0;max-width:none}}" +
    // Telas de 360 px: aperta espaços para o alternador de tema não passar da borda.
    "@media (max-width:400px){#cms-menubar .mb-right{gap:4px}#cms-menubar .mb-btn{padding:8px 6px}" +
    "#cms-menubar .mb-brand{padding-right:6px}#cms-menubar .mb-tema{width:32px}}" +
    "@media (max-width:340px){#cms-menubar{padding:0 4px}#cms-menubar .mb-btn{padding:8px 4px;gap:3px}" +
    "#cms-menubar .mb-brand img{height:26px;padding:2px 4px}#cms-menubar .mb-tema{width:30px}}" +
    "@media print{#cms-menubar{display:none}}";

  // Fonte do padrão visual CMS: "Google Sans" (mesma do Google Sheets).
  function montarFontes() {
    if (document.getElementById("menubar-fontes")) return;
    var l = document.createElement("link");
    l.id = "menubar-fontes";
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&display=swap";
    document.head.appendChild(l);
  }

  function montarEstilo() {
    if (document.getElementById("menubar-estilo")) return;
    var estilo = document.createElement("style");
    estilo.id = "menubar-estilo";
    estilo.textContent = CSS;
    document.head.appendChild(estilo);
    montarFontes();
  }

  function elemento(tag, classe, texto) {
    var el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;
    return el;
  }

  // Ícone SVG do sprite da página (decorativo). Nome fora do padrão "i-..." é
  // tratado como texto livre, para configurações antigas que usavam emoji.
  function icone(nome, classe) {
    var span = elemento("span", classe || "mb-icone");
    span.setAttribute("aria-hidden", "true");
    if (/^i-[a-z-]+$/.test(String(nome || ""))) {
      span.innerHTML = '<svg class="i"><use href="#' + nome + '"/></svg>';
    } else {
      span.textContent = nome || "•";
    }
    return span;
  }

  /**
   * Monta os itens de um grupo. O sistema em que a pessoa já está vira
   * texto sem link, marcado "(atual)" — mesmo comportamento do ROI BNI.
   * @param {object[]} itens - Lista { nome, icone, url }
   * @param {string} atual - Nome do sistema atual ("" se nenhum)
   * @return {HTMLElement} Dropdown preenchido
   */
  function montarDropdown(itens, atual) {
    var drop = elemento("div", "mb-dropdown");
    itens.forEach(function (s) {
      if (!s || !s.nome) return;
      if (s.nome === atual) {
        var span = elemento("span", "mb-item mb-atual");
        span.setAttribute("aria-current", "page");
        span.appendChild(icone(s.icone));
        span.appendChild(document.createTextNode(s.nome + " (atual)"));
        drop.appendChild(span);
        return;
      }
      // href via setAttribute com a URL vinda da configuração da própria
      // organização; nada aqui vem da URL da página ou de entrada de usuário.
      var a = elemento("a", "mb-item");
      a.setAttribute("href", String(s.url || "#"));
      a.appendChild(icone(s.icone));
      a.appendChild(document.createTextNode(s.nome));
      drop.appendChild(a);
    });
    return drop;
  }

  /**
   * Liga o comportamento de menu: clique abre/fecha, hover troca entre
   * menus já abertos, clique fora ou Esc fecha tudo; seta para baixo abre
   * e percorre os itens, seta para cima volta, Esc devolve o foco ao botão.
   * @param {HTMLElement} barra - Elemento da barra
   */
  function ligarInteracao(barra) {
    var menus = Array.prototype.slice.call(barra.querySelectorAll(".mb-menu"));
    var algumAberto = false;

    function fecharTodos() {
      menus.forEach(function (m) {
        m.classList.remove("aberto");
        m.querySelector(".mb-btn").setAttribute("aria-expanded", "false");
      });
      algumAberto = false;
    }
    function abrir(menu) {
      menus.forEach(function (m) {
        var aberto = m === menu;
        m.classList.toggle("aberto", aberto);
        m.querySelector(".mb-btn").setAttribute("aria-expanded", aberto ? "true" : "false");
      });
      algumAberto = true;
    }
    function itens(menu) {
      return Array.prototype.slice.call(menu.querySelectorAll("a.mb-item"));
    }

    menus.forEach(function (menu) {
      var btn = menu.querySelector(".mb-btn");
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (menu.classList.contains("aberto")) { fecharTodos(); } else { abrir(menu); }
      });
      btn.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          abrir(menu);
          var lista = itens(menu);
          if (lista.length) lista[0].focus();
        }
      });
      menu.addEventListener("keydown", function (e) {
        var lista = itens(menu);
        var i = lista.indexOf(document.activeElement);
        if (i === -1) return;
        if (e.key === "ArrowDown") { e.preventDefault(); lista[(i + 1) % lista.length].focus(); }
        if (e.key === "ArrowUp") { e.preventDefault(); lista[(i - 1 + lista.length) % lista.length].focus(); }
      });
      menu.addEventListener("mouseenter", function () {
        if (algumAberto && !menu.classList.contains("aberto")) abrir(menu);
      });
    });

    document.addEventListener("click", fecharTodos);
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var aberto = menus.filter(function (m) { return m.classList.contains("aberto"); })[0];
      fecharTodos();
      if (aberto) aberto.querySelector(".mb-btn").focus();
    });
  }

  /**
   * Empurra a página para baixo da barra fixa, somando à distância que a
   * página já tinha. Barra fixa (e não sticky) porque o padding do body
   * muda de página para página — no formulário são 20px, no dashboard
   * zero — e sticky deixaria uma faixa vazia acima em uma delas.
   */
  function compensarAltura() {
    var atual = parseFloat(window.getComputedStyle(document.body).paddingTop) || 0;
    document.body.style.paddingTop = (atual + ALTURA) + "px";
  }

  function iniciar() {
    if (cfg.exibir === false) return;
    var grupos = cfg.grupos || [];
    if (!grupos.length) return;              // sem sistemas configurados: sem barra
    if (document.getElementById("cms-menubar")) return;

    montarEstilo();
    var atual = window.MENUBAR_ATUAL || cfg.sistemaAtual || "";

    var barra = elemento("header", "");
    barra.id = "cms-menubar";

    var brand = elemento("div", "mb-brand");
    if (cfg.logoUrl) {
      var img = elemento("img", "");
      img.setAttribute("src", String(cfg.logoUrl));
      // alt vazio de propósito: o título ao lado já nomeia a marca, e um
      // alt preenchido duplicaria o texto quando a imagem não carregasse.
      img.setAttribute("alt", "");
      brand.appendChild(img);
    }
    if (cfg.titulo) brand.appendChild(elemento("span", "mb-titulo", cfg.titulo));
    barra.appendChild(brand);

    var nav = elemento("nav", "mb-menus");
    nav.setAttribute("aria-label", "Sistemas");
    grupos.forEach(function (g) {
      if (!g || !g.nome || !(g.itens || []).length) return;
      var menu = elemento("div", "mb-menu");
      menu.setAttribute("data-menu", g.nome);
      var btn = elemento("button", "mb-btn");
      btn.setAttribute("type", "button");
      btn.setAttribute("aria-haspopup", "true");
      btn.setAttribute("aria-expanded", "false");
      btn.appendChild(document.createTextNode(g.nome + " "));
      btn.appendChild(icone("i-desce", "mb-chev"));
      menu.appendChild(btn);
      menu.appendChild(montarDropdown(g.itens, atual));
      nav.appendChild(menu);
    });
    barra.appendChild(nav);

    // Área de widgets: clima + relógio. Se a página já tem um #clima-topo,
    // ele é MOVIDO para cá (com o que já estiver dentro) em vez de duplicado;
    // se não tem, a barra cria o ponto de montagem. Nos dois casos clima.js e
    // relogio.js encontram o mesmo #clima-topo de sempre e nada muda neles.
    var right = elemento("div", "mb-right");
    var topo = document.getElementById("clima-topo");
    if (!topo) {
      topo = elemento("div", "");
      topo.id = "clima-topo";
    }
    right.appendChild(topo);
    barra.appendChild(right);

    // Bloco de usuário: nestas páginas não há login do Google, então ele só
    // aparece se a organização informar o nome por configuração. Nos web
    // apps do Apps Script quem preenche é o servidor (<?= usuario ?>).
    if (cfg.usuario) {
      var quem = elemento("div", "mb-quem");
      if (cfg.fotoUsuario) {
        var av = elemento("img", "mb-avatar");
        av.setAttribute("src", String(cfg.fotoUsuario));
        av.setAttribute("alt", "");
        quem.appendChild(av);
      } else {
        quem.appendChild(icone("i-usuario", "mb-icone"));
      }
      quem.appendChild(document.createTextNode(" " + cfg.usuario));
      right.appendChild(quem);
    }

    // Alternador de tema (auto, claro, escuro), do tema.js.
    if (window.CmsTema) right.appendChild(window.CmsTema.criarBotao("mb-tema"));

    // Depois do link "Ir para o conteúdo", para ele continuar sendo o primeiro alvo do Tab.
    var pular = document.querySelector(".pular-conteudo");
    if (pular && pular.parentNode === document.body) {
      document.body.insertBefore(barra, pular.nextSibling);
    } else {
      document.body.insertBefore(barra, document.body.firstChild);
    }
    compensarAltura();
    ligarInteracao(barra);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
