/**
 * KPI count-up padrão do ecossistema (2026-12-02, pedido do Regnon: "count-up padrão para todos os KPIs").
 *
 * FONTE ÚNICA. Editar só aqui e rodar `_COMUM_WEBAPPS/sincronizar.ps1` (copia para os web apps do Apps Script
 * como `KpiCountUp.html` e para os projetos Next.js como `public/kpi-countup.js` / `src/lib/kpi-countup.js`).
 *
 * Como funciona (sem mexer na função que desenha cada KPI):
 *   KpiCountUp.auto('.metric-value, .kpi-valor');
 * Um MutationObserver vigia os elementos que casam com o seletor. Quando o texto de um deles muda para algo com
 * número, cada número do texto "corre" de 0 (primeira vez, ao entrar na tela) ou do valor anterior (atualização)
 * até o valor final, mantendo prefixo, sufixo, casas decimais e separadores pt-BR ("R$ 1.234,56", "12,5%", "3 | 2").
 * O texto final é SEMPRE o texto original, byte a byte.
 *
 * Regras de segurança:
 *  - respeita prefers-reduced-motion (valor direto);
 *  - só anima elemento "folha" (sem filhos elemento): spinner, ícones e marcação interna ficam intactos;
 *  - ignora data, hora, telefone e decimal com ponto ("1.5", "12.50"): fica o texto como veio;
 *  - `data-countup="off"` no elemento desliga; `data-countup="on"` força mesmo fora do seletor;
 *  - nunca lança erro para a tela: qualquer falha deixa o texto original.
 */
(function (global) {
  'use strict';

  var DURACAO_ENTRADA = 900;   // ms, primeira exibição
  var DURACAO_ATUALIZA = 600;  // ms, valor mudou depois de já exibido
  var NUM = /\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g;
  // Datas, horas, telefones/códigos com separador, e decimal com ponto (1.5 / 12.50): não animar.
  var PROIBIDO = /\d[\/:]\d|\d-\d|\d\.\d{1,2}(?!\d)/;

  /** "1.234,56" -> 1234.56 */
  function lerNumero(tok) {
    return parseFloat(tok.replace(/\./g, '').replace(',', '.'));
  }

  /** Quantidade de casas decimais do token ("1.234,56" -> 2). */
  function casasDe(tok) {
    var m = /,(\d+)$/.exec(tok);
    return m ? m[1].length : 0;
  }

  /** Formata no padrão pt-BR, sem Intl (o ICU do servidor e o do navegador divergem). */
  function formatar(n, casas, comMilhar) {
    var v = Math.abs(n).toFixed(casas);
    var p = v.split('.');
    var inteiro = comMilhar ? p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') : p[0];
    return casas > 0 ? inteiro + ',' + p[1] : inteiro;
  }

  /**
   * Quebra o texto em pedaços: { t: 'txt', v } e { t: 'num', v, casas, milhar, tok }.
   * Devolve null quando o texto não deve animar.
   */
  function quebrar(texto) {
    if (!texto || PROIBIDO.test(texto)) return null;
    var partes = [], ultimo = 0, achou = false, m;
    NUM.lastIndex = 0;
    while ((m = NUM.exec(texto))) {
      if (m.index > ultimo) partes.push({ t: 'txt', v: texto.slice(ultimo, m.index) });
      var v = lerNumero(m[0]);
      if (!isFinite(v)) return null;
      // Zeros à esquerda ("007") ou número gigante (ids, CPF/CNPJ) não são KPI: não animar.
      if (/^0\d/.test(m[0]) || m[0].replace(/\D/g, '').length > 12) return null;
      partes.push({ t: 'num', v: v, casas: casasDe(m[0]), milhar: m[0].indexOf('.') >= 0, tok: m[0] });
      ultimo = m.index + m[0].length;
      achou = true;
    }
    if (!achou) return null;
    if (ultimo < texto.length) partes.push({ t: 'txt', v: texto.slice(ultimo) });
    return partes;
  }

  /** Texto no instante p (0..1) indo de `de` (array de números ou null = zeros) até o valor final. */
  function montar(partes, de, p) {
    var i = 0, s = '';
    for (var k = 0; k < partes.length; k++) {
      var x = partes[k];
      if (x.t === 'txt') { s += x.v; continue; }
      var ini = de && de[i] != null ? de[i] : 0;
      i++;
      s += formatar(ini + (x.v - ini) * p, x.casas, x.milhar);
    }
    return s;
  }

  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }

  function reduzMovimento() {
    try { return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  var temDom = typeof global.document !== 'undefined' && typeof global.MutationObserver !== 'undefined';

  // ---------------- DOM ----------------
  var estado = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  var observadorMut = null;
  var observadorVis = null;
  var seletores = [];

  function casa(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.getAttribute('data-countup') === 'off') return false;
    if (el.getAttribute('data-countup') === 'on') return true;
    for (var i = 0; i < seletores.length; i++) {
      try { if (el.matches(seletores[i])) return true; } catch (e) { /* seletor inválido */ }
    }
    return false;
  }

  function dadosDe(el) {
    var d = estado.get(el);
    if (!d) { d = { final: null, valores: null, raf: 0, visto: false, pendente: null }; estado.set(el, d); }
    return d;
  }

  function parar(el, d) {
    if (d.raf) { global.cancelAnimationFrame(d.raf); d.raf = 0; }
  }

  function escrever(el, texto) {
    if (el.textContent !== texto) el.textContent = texto;
  }

  /** Anima o elemento até o texto atual dele. Chamada a cada mudança de texto. */
  function atualizar(el) {
    var d = dadosDe(el);
    if (el.children && el.children.length) return;           // só folhas
    var texto = el.textContent;
    if (texto === d.final) return;                            // mudança causada por nós mesmos
    var partes = quebrar(texto);
    if (!partes) { parar(el, d); d.final = texto; d.valores = null; return; }

    var primeira = d.valores == null;
    d.final = texto;
    parar(el, d);

    var alvo = partes.filter(function (x) { return x.t === 'num'; }).map(function (x) { return x.v; });
    var de = primeira ? null : d.valores;
    d.valores = alvo;

    if (reduzMovimento() || typeof global.requestAnimationFrame !== 'function') return; // texto já está final

    var correr = function () {
      var dur = primeira ? DURACAO_ENTRADA : DURACAO_ATUALIZA;
      var ini = null;
      var passo = function (t) {
        if (ini == null) ini = t;
        var p = Math.min(1, (t - ini) / dur);
        if (p >= 1) { escrever(el, texto); d.raf = 0; observadorMut.takeRecords(); return; }
        escrever(el, montar(partes, de, easeOut(p)));
        observadorMut.takeRecords();                         // descarta o eco das nossas próprias escritas
        d.raf = global.requestAnimationFrame(passo);
      };
      escrever(el, montar(partes, de, 0));
      observadorMut.takeRecords();
      d.raf = global.requestAnimationFrame(passo);
    };

    // Primeira exibição: espera o KPI aparecer na tela (aba escondida/rolagem) para a contagem ser vista.
    if (primeira && typeof global.IntersectionObserver !== 'undefined') {
      if (!observadorVis) {
        observadorVis = new global.IntersectionObserver(function (entradas) {
          entradas.forEach(function (e) {
            if (!e.isIntersecting) return;
            observadorVis.unobserve(e.target);
            var dd = estado.get(e.target);
            if (dd && dd.pendente) { var f = dd.pendente; dd.pendente = null; f(); }
          });
        });
      }
      d.pendente = correr;
      observadorVis.observe(el);
    } else {
      correr();
    }
  }

  function varrer(raiz) {
    if (!raiz) return;
    if (raiz.nodeType === 1 && casa(raiz)) atualizar(raiz);
    if (raiz.querySelectorAll) {
      var lista = raiz.querySelectorAll(seletores.concat('[data-countup="on"]').join(','));
      for (var i = 0; i < lista.length; i++) if (casa(lista[i])) atualizar(lista[i]);
    }
  }

  /** Elemento KPI que contém (ou é) este nó, se houver. */
  function kpiDe(no) {
    var el = no && no.nodeType === 3 ? no.parentElement : no;
    while (el && el.nodeType === 1) {
      if (casa(el)) return el;
      el = el.parentElement;
    }
    return null;
  }

  function aoMudar(registros) {
    var vistos = [];
    for (var i = 0; i < registros.length; i++) {
      var r = registros[i];
      var alvo = kpiDe(r.target);
      if (alvo && vistos.indexOf(alvo) < 0) { vistos.push(alvo); atualizar(alvo); }
      if (r.addedNodes) {
        for (var j = 0; j < r.addedNodes.length; j++) {
          var n = r.addedNodes[j];
          if (n.nodeType === 1) varrer(n);
          else if (n.nodeType === 3) { var k = kpiDe(n); if (k && vistos.indexOf(k) < 0) { vistos.push(k); atualizar(k); } }
        }
      }
    }
  }

  /**
   * Liga o count-up para os elementos que casam com o seletor (aceita vários: 'a, b').
   * Pode ser chamada mais de uma vez; os seletores se somam.
   */
  function auto(seletor, raiz) {
    if (!temDom || !estado) return;
    try {
      if (seletor) seletores.push(seletor);
      var base = raiz || global.document.body || global.document.documentElement;
      if (!observadorMut) {
        observadorMut = new global.MutationObserver(aoMudar);
        observadorMut.observe(base, { childList: true, subtree: true, characterData: true });
      }
      varrer(base);
    } catch (e) { /* nunca quebrar a tela */ }
  }

  var api = {
    auto: auto,
    // Expostos para teste e para quem precisar formatar igual:
    _quebrar: quebrar, _montar: montar, _formatar: formatar, _lerNumero: lerNumero,
  };
  global.KpiCountUp = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
