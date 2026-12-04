/**
 * Card de clima com reserva em Chromium real (Playwright), com as APIs SIMULADAS por page.route.
 * Prova: (1) Open-Meteo com erro 429 → o card aparece com os dados do MET Norway;
 * (2) Open-Meteo OK → o MET Norway não é consultado; (3) as duas falham → o card fica escondido sem erro.
 * Pulado quando o Playwright não está instalado (o CI padrão deste repositório não o instala).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

let chromium = null;
try { ({ chromium } = require("playwright")); } catch { /* sem Playwright: teste vivo pulado */ }

const PAGINA = "https://perfil-clima.invalid/pagina.html";
const SCRIPT = "https://perfil-clima.invalid/clima.js";
const HTML = `<!doctype html><html><head><meta charset="utf-8">
  <script>window.CONFIG_ESCOLA = { clima: { fonte: "cidade", cidade: "Ribeirão Preto", latitude: -21.18, longitude: -47.81, mostrarConfiguracoes: false } };</script>
  <script src="${SCRIPT}" defer></script></head>
  <body><div id="clima-topo"></div></body></html>`;

const FIXTURE_OPEN_METEO = {
  current: { temperature_2m: 27.4, apparent_temperature: 29.1, relative_humidity_2m: 48, is_day: 1, weather_code: 2 },
  daily: { temperature_2m_max: [31], temperature_2m_min: [19] }
};

// Três pontos de hora em hora: menor 18, maior 25; agora 21,4 °C, nublado parcial de dia.
const FIXTURE_MET_NO = {
  properties: {
    timeseries: [
      { time: "2026-12-03T12:00:00Z", data: {
          instant: { details: { air_temperature: 21.4, relative_humidity: 55.2 } },
          next_1_hours: { summary: { symbol_code: "partlycloudy_day" } } } },
      { time: "2026-12-03T13:00:00Z", data: { instant: { details: { air_temperature: 25.0 } } } },
      { time: "2026-12-03T14:00:00Z", data: { instant: { details: { air_temperature: 18.0 } } } }
    ]
  }
};

async function abrirComRespostas(browser, { openMeteo, metNo }) {
  const contexto = await browser.newContext();
  const pagina = await contexto.newPage();
  const chamadas = { metNo: 0, openMeteo: 0 };

  await pagina.route(PAGINA, (r) => r.fulfill({ contentType: "text/html", body: HTML }));
  await pagina.route(SCRIPT, (r) => r.fulfill({
    contentType: "application/javascript",
    body: fs.readFileSync(path.join(__dirname, "..", "clima.js"), "utf8")
  }));
  await pagina.route("https://api.open-meteo.com/**", (r) => {
    chamadas.openMeteo++;
    r.fulfill(openMeteo);
  });
  await pagina.route("https://api.met.no/**", (r) => {
    chamadas.metNo++;
    r.fulfill(metNo);
  });

  await pagina.goto(PAGINA);
  // Respostas simuladas são imediatas: 1,5 s cobre as duas tentativas (principal e reserva).
  await pagina.waitForTimeout(1500);
  return { contexto, pagina, chamadas };
}

test("Open-Meteo com 429 → card aparece com os dados do MET Norway", { skip: !chromium && "playwright indisponível", timeout: 60000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { contexto, pagina, chamadas } = await abrirComRespostas(browser, {
      openMeteo: { status: 429, contentType: "application/json", body: '{"error":true,"reason":"Daily API request limit exceeded."}' },
      metNo: { status: 200, contentType: "application/json", body: JSON.stringify(FIXTURE_MET_NO) }
    });
    const card = pagina.locator("#weather-card");
    await card.waitFor({ state: "visible", timeout: 5000 });
    const texto = await card.innerText();
    assert.match(texto, /21°C/, "temperatura do MET Norway (21,4 arredondado)");
    assert.match(texto, /Ribeirão Preto/);
    const dica = await card.getAttribute("title");
    assert.match(dica, /mín 18°/);
    assert.match(dica, /máx 25°/);
    assert.match(dica, /umidade 55%/);
    assert.ok(chamadas.openMeteo >= 1, "tentou o Open-Meteo primeiro");
    assert.ok(chamadas.metNo >= 1, "usou o MET Norway como reserva");
    await contexto.close();
  } finally {
    await browser.close();
  }
});

test("Open-Meteo OK → MET Norway não é consultado", { skip: !chromium && "playwright indisponível", timeout: 60000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { contexto, pagina, chamadas } = await abrirComRespostas(browser, {
      openMeteo: { status: 200, contentType: "application/json", body: JSON.stringify(FIXTURE_OPEN_METEO) },
      metNo: { status: 200, contentType: "application/json", body: JSON.stringify(FIXTURE_MET_NO) }
    });
    const card = pagina.locator("#weather-card");
    await card.waitFor({ state: "visible", timeout: 5000 });
    assert.match(await card.innerText(), /27°C/, "temperatura do Open-Meteo");
    assert.strictEqual(chamadas.metNo, 0, "reserva não é chamada quando a principal responde");
    await contexto.close();
  } finally {
    await browser.close();
  }
});

test("as duas APIs falham → card fica escondido, sem erro na página", { skip: !chromium && "playwright indisponível", timeout: 60000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { contexto, pagina } = await abrirComRespostas(browser, {
      openMeteo: { status: 429, contentType: "application/json", body: "{}" },
      metNo: { status: 503, contentType: "text/plain", body: "indisponível" }
    });
    const card = pagina.locator("#weather-card");
    assert.strictEqual(await card.isVisible(), false);
    await contexto.close();
  } finally {
    await browser.close();
  }
});
