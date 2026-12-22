// Guarda do padrão visual v2 (CMS/BNI) no Perfil Comportamental.
// Confere o que se quebra em silêncio: tokens ligados nas duas páginas, marca por
// config.js, nenhum hex solto na interface, nenhum emoji de ícone e nenhum travessão
// em texto de tela. Não abre navegador (a conferência visual é feita à parte).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.join(__dirname, "..");
const ler = (f) => fs.readFileSync(path.join(raiz, f), "utf8");

const PAGINAS = ["index.html", "dashboard.html"];
const INTERFACE = ["index.html", "dashboard.html", "menubar.js", "clima.js", "relogio.js", "tema.js"];

test("as duas páginas carregam tema.js e tokens-v2.css (tema antes da pintura)", () => {
  for (const f of PAGINAS) {
    const h = ler(f);
    assert.ok(/<script src="tema\.js"><\/script>/.test(h), f + " sem tema.js");
    assert.ok(/<link rel="stylesheet" href="tokens-v2\.css">/.test(h), f + " sem tokens-v2.css");
    // tema.js precisa vir logo depois do config.js (lê a marca dele) e antes do CSS da página
    assert.ok(h.indexOf("config.js") < h.indexOf("tema.js"), f + ": tema.js antes do config.js");
    assert.ok(h.indexOf("tema.js") < h.indexOf("<style>"), f + ": tema.js depois do <style>");
  }
});

test("tokens-v2.css é a cópia marcada do gerado (claro, escuro, auto e marca BNI)", () => {
  const c = ler("tokens-v2.css");
  assert.ok(c.includes("TOKENS:START") && c.includes("TOKENS:END"));
  assert.ok(c.includes(':root[data-tema="escuro"]'));
  assert.ok(c.includes(':root:not([data-tema])'), "Auto precisa ser o padrão");
  assert.ok(c.includes(':root[data-marca="bni"]'));
  assert.ok(c.includes("--accent: #10b26c"), "acento Verde Esmeralda");
});

test("config.js é CMS e config.bni.js é BNI, com os valores v2", () => {
  const cms = ler("config.js");
  const bni = ler("config.bni.js");
  assert.ok(/marca:\s*"cms"/.test(cms));
  assert.ok(/marca:\s*"bni"/.test(bni));
  assert.ok(/corPrimaria:\s*"#c62828"/.test(bni), "vermelho BNI v2");
  assert.ok(/corPrimaria:\s*"#1c1f22"/.test(cms), "Grafite (paleta 2026-12-21)");
});

test("verde-petróleo antigo não volta como cor de marca (paleta 2026-12-21)", () => {
  // Permitido só nas listas de cores legadas (comparação), nunca nos arquivos de marca.
  const antigo = ["0f5c56", "4fb3a9"].map((h) => new RegExp("#" + h, "i"));
  for (const f of ["tokens-v2.css", "config.js", "config.bni.js", "manifest.webmanifest", "menubar.js", "clima.js", "relogio.js", "apps-script/Codigo.gs"]) {
    for (const re of antigo) assert.ok(!re.test(ler(f)), f + " ainda tem a cor antiga " + re);
  }
});

test("nenhum hex solto na interface (exceto linhas com hex-ok)", () => {
  const RE = /(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
  for (const f of INTERFACE) {
    ler(f).split(/\r?\n/).forEach((linha, i) => {
      if (/hex-ok/.test(linha)) return;
      const achados = linha.match(RE);
      assert.ok(!achados, f + ":" + (i + 1) + " hex solto " + (achados || []).join(", "));
    });
  }
});

test("sem emoji como ícone e sem travessão em texto de tela", () => {
  const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}]/u;
  for (const f of ["index.html", "dashboard.html", "menubar.js", "tema.js"]) {
    ler(f).split(/\r?\n/).forEach((linha, i) => {
      // comentários de código ficam de fora; a regra vale para o que a pessoa lê
      const t = linha.trim();
      if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("<!--")) return;
      assert.ok(!EMOJI.test(linha), f + ":" + (i + 1) + " emoji ou seta como ícone");
      assert.ok(!linha.includes("—"), f + ":" + (i + 1) + " travessão em texto");
    });
  }
});

test("o config.js usa símbolos do sprite nos ícones da barra", () => {
  const cfg = ler("config.js");
  const icones = [...cfg.matchAll(/icone:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(icones.length > 0);
  const sprite = ler("index.html");
  for (const nome of icones) {
    assert.ok(/^i-[a-z-]+$/.test(nome), "ícone fora do padrão: " + nome);
    assert.ok(sprite.includes('id="' + nome + '"'), "símbolo ausente no sprite: " + nome);
  }
});

test("páginas têm marcos, link de pular e foco visível global", () => {
  for (const f of PAGINAS) {
    const h = ler(f);
    assert.ok(/<main[ >]/.test(h), f + " sem <main>");
    assert.ok(/<h1[ >]/.test(h), f + " sem <h1>");
    assert.ok(h.includes('class="pular-conteudo"'), f + " sem link de pular");
    assert.ok(/:focus-visible\s*\{/.test(h), f + " sem foco visível global");
    assert.ok(!/outline:\s*none/.test(h), f + " tira o contorno de foco");
  }
});

test("a marca BNI nunca pinta status (selos de estado usam os tokens de estado)", () => {
  const d = ler("dashboard.html");
  assert.ok(/\.badge\.atencao\{[^}]*var\(--attn/.test(d));
  assert.ok(/\.badge\.critico\{[^}]*var\(--crit/.test(d));
});

test("rodada 2: placa do logo clara nos dois temas, marca BNI antiga preservada e arquivo só claro", () => {
  assert.ok(!/mb-brand img\{[^}]*var\(--surface\)/.test(ler("menubar.js")), "placa do logo usa --surface (some no escuro)");
  assert.ok(!/id="topbar-logo"[^>]*var\(--surface\)/.test(ler("dashboard.html")), "placa do logo do painel usa --surface");
  const vm = require("node:vm");
  const ctx = { window: {}, document: { documentElement: { setAttribute() {}, getAttribute() {}, style: {} }, querySelectorAll: () => [], addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }) };
  ctx.window = ctx; ctx.CONFIG_ESCOLA = {};
  vm.createContext(ctx);
  vm.runInContext(ler("tema.js"), ctx);
  assert.strictEqual(ctx.CmsTema.marcaEfetiva({ corSecundaria: "#e04b60" }), "bni");
  assert.strictEqual(ctx.CmsTema.marcaEfetiva({ corSecundaria: "#0a4642" }), "cms");
  assert.strictEqual(ctx.CmsTema.marcaEfetiva({ corSecundaria: "#123456" }), "personalizada");
  const arq = ler("arquivo/teste-completo-v2.1.html");
  assert.ok(/color-scheme:\s*light/.test(arq), "página arquivada precisa forçar color-scheme claro");
});

test("corPersonalizada define --accent-hover conforme o texto e limpa ao remover", () => {
  const vm = require("node:vm");
  const props = {};
  const style = { setProperty: (n, v) => { props[n] = v; }, removeProperty: (n) => { delete props[n]; } };
  const ctx = { window: {}, document: { documentElement: { setAttribute() {}, getAttribute() {}, style }, querySelectorAll: () => [], addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }) };
  ctx.window = ctx; ctx.CONFIG_ESCOLA = {};
  vm.createContext(ctx);
  vm.runInContext(ler("tema.js"), ctx);
  ctx.CmsTema.corPersonalizada("#123456"); // escuro: texto branco, hover escurece
  assert.strictEqual(props["--on-accent"], "#ffffff");
  assert.ok(/#000\)$/.test(props["--accent-hover"]), "hover deveria escurecer");
  ctx.CmsTema.corPersonalizada("#10b26c"); // claro: texto escuro, hover clareia
  assert.notStrictEqual(props["--on-accent"], "#ffffff");
  assert.ok(/#fff\)$/.test(props["--accent-hover"]), "hover deveria clarear");
  ctx.CmsTema.corPersonalizada("");
  assert.strictEqual(props["--accent-hover"], undefined);
});
