import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AUDIT_PLAYWRIGHT_PATH || "playwright");
const source = await readFile(new URL("../../pamyatka-povara (6).html", import.meta.url));
const server = createServer((request, response) => {
  if (request.url === "/") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    response.end(source);
  } else {
    response.writeHead(404);
    response.end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const origin = `http://127.0.0.1:${server.address().port}`;

const results = [];
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.AUDIT_BROWSER_PATH || undefined,
    args: ["--disable-background-networking", "--no-first-run"],
  });
  console.log(`Chromium ${browser.version()} on ${process.platform} (isolated context, loopback HTTP)`);
  const context = await browser.newContext({ acceptDownloads: true });
  await context.route(/^https?:\/\//, route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  const verify = async (id, description, test) => {
    try {
      await test();
      results.push({ id, description, result: "PASS" });
    } catch (error) {
      results.push({ id, description, result: "FAIL", error: error.message });
    }
  };
  const go = async route => {
    await page.goto(`${origin}/#/${route}`);
    await page.waitForFunction(() => typeof prevHash !== "undefined" && prevHash === location.hash);
    await page.locator("#app").waitFor();
  };
  const hasText = async (selector, pattern) => {
    await page.waitForFunction(({ selector, source, flags }) => {
      const element = document.querySelector(selector);
      return element && new RegExp(source, flags).test(element.innerText);
    }, { selector, source: pattern.source, flags: pattern.flags });
  };
  const tap = href => page.locator(`[data-act="nav"][data-href="${href}"]`).first().click();

  await verify("B01", "Home, category tabs, rendered recipe and browser-backed navigation", async () => {
    await go("");
    assert.equal(await page.locator(".tile").count(), 11);
    await hasText("details summary", /\(19 документов\)/);
    await tap("#/cat/pizza");
    await tap("#/cat/pizza/k");
    await tap("#/r/k-burger");
    await hasText("#app .h1", /К-пицца бургер[\s\S]*192 г/);
    await hasText("#app .ing", /Тесто для пиццы 110 г пф/);
    assert.equal(await page.locator("#app .step").count(), 8);
    await page.locator("#backBtn").click();
    await page.waitForURL("**/#/cat/pizza/k");
    await hasText(".tab.on", /К-пицца/);
  });
  await verify("B02", "All embedded cards render by their public hash route", async () => {
    const cards = await page.evaluate(() => allCards().map(({ id, name }) => ({ id, name })));
    assert.ok(cards.length > 0);
    for (const { id, name } of cards) {
      await go(`r/${id}`);
      assert.equal(await page.title(), name, id);
      assert.ok(await page.locator("#app .h1").count(), id);
    }
    console.log(`Rendered ${cards.length} embedded card routes`);
  });
  await verify("B03", "Preparation, set composition links, and raw ingredient listing/filter", async () => {
    await go("r/pz-mexican");
    await tap("#/r/sh-jalapeno");
    await hasText(".h1", /Перец халапеньо — нарезка/);
    await go("r/set-1");
    await tap("#/r/rl-phil-light");
    await hasText(".h1", /Филадельфия лайт/);
    await go("base");
    await page.locator("#baseFilter").fill("халапеньо");
    assert.equal(await page.locator("#baseRows .item").count(), 1);
    await page.locator("#baseRows .item").click();
    await hasText(".h1", /Перец халапеньо/);
    await hasText("#app", /Карточка приготовления[\s\S]*Где используется[\s\S]*Сроки хранения/);
  });
  await verify("B04", "Checklist progress persists across reload and resets", async () => {
    await go("r/pz-mexican");
    await page.locator(".step").first().click();
    await hasText("#pCount", /^1\/8$/);
    await page.reload();
    await hasText("#pCount", /^1\/8$/);
    await page.locator("#pReset").click();
    await hasText("#pCount", /^0\/8$/);
  });
  await verify("B05", "Preset batch rows, selected-session state, rice formula and rounding discrepancy", async () => {
    await go("r/pf-dough");
    await hasText("[data-yield]", /4800 г.*258 г/);
    await page.getByRole("button", { name: "4 шт", exact: true }).click();
    await hasText("[data-qrow='0']", /^1500 г$/);
    await hasText("[data-yield]", /2400 г.*129 г/);
    await go("r/rp-rice");
    await page.locator("#riceCalc").fill("1000");
    await hasText("#riceCalcRes", /150 г.*9 г/);
    await page.locator("#riceCalc").fill("1500");
    await hasText("#riceCalcRes", /225 г.*13 г/);
    await page.locator("#riceCalc").fill("0");
    await hasText("#riceCalcRes", /— г.*— г/);
    await go("r/pf-dough");
    await hasText("[data-yield]", /2400 г.*129 г/);
    await page.reload();
    await hasText("[data-yield]", /4800 г.*258 г/);
  });
  await verify("B06", "Shelf filter, defrost page and duplicated factory warning", async () => {
    await go("shelf");
    await page.locator("#shelfFilter").fill("халапеньо");
    assert.equal(await page.locator("#shelfRows td.tt").count(), 2);
    await hasText("#shelfRows", /36 ч/);
    await hasText("#shelfRows", /7 суток/);
    await go("defrost");
    assert.equal(await page.locator("#app .item").count(), 3);
    await tap("#/r/df-general");
    await page.locator("#app .step").first().waitFor();
    assert.equal(await page.locator("#app .warn").count(), 4);
    assert.equal(await page.locator("#app .warn").filter({ hasText: "Повторная заморозка запрещена." }).count(), 2);
  });
  await verify("B07", "Global search lowercases Roman/Cyrillic text but does not fold ё", async () => {
    await go("");
    await page.locator("[data-act='searchPanel']").click();
    const input = page.locator("#searchInput");
    await input.fill("   МЕКСИКАНСКАЯ  ");
    await hasText("#searchResults", /Пицца Мексиканская/);
    await input.fill("запечённый с огурцом");
    assert.equal(await page.locator("#searchResults [data-href='#/r/bk-cucumber']").count(), 1);
    await input.fill("запеченный с огурцом");
    assert.equal(await page.locator("#searchResults [data-href='#/r/bk-cucumber']").count(), 0);
    await input.fill("78039348");
    await hasText("#searchResults", /Ничего не найдено/);
  });
  await verify("B08", "Font setting survives reload", async () => {
    await go("");
    await page.locator("#fontBtn").click();
    assert.equal(await page.locator("html").evaluate(el => getComputedStyle(el).fontSize), "18.4px");
    await page.reload();
    assert.equal(await page.locator("html").evaluate(el => getComputedStyle(el).fontSize), "18.4px");
  });
  await verify("B09", "Parallel timers, expiry controls, reload loss and native-toggle persistence", async () => {
    await page.clock.install();
    await page.reload();
    await go("r/pf-bun");
    await page.locator(".tchip").click();
    await hasText("#tBadge", /^1$/);
    await go("r/pz-mexican");
    await page.locator(".tchip").click();
    await page.locator("[data-act='timersPanel']").click();
    assert.equal(await page.locator("#timerList .trow").count(), 2);
    await page.clock.fastForward(16_000);
    await hasText("#timerList", /Готово!/);
    await page.locator("[data-act='stopAllRinging']").click();
    assert.equal(await page.locator("#timerList .trow").count(), 1);
    await page.locator("[data-act='toggleNative']").click();
    await hasText("[data-act='toggleNative']", /ВЫКЛ/);
    await page.reload();
    await page.locator("[data-act='timersPanel']").click();
    await hasText("[data-act='toggleNative']", /ВЫКЛ/);
    await hasText("#timerList", /Нет активных таймеров/);
  });
  await verify("B10", "JSON export, ordinary import/reload/reset and invalid JSON rejection", async () => {
    const readDownload = async download => {
      const chunks = [];
      for await (const chunk of await download.createReadStream()) chunks.push(chunk);
      return Buffer.concat(chunks);
    };
    await go("update");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("[data-act='exportJson']").click(),
    ]);
    const data = JSON.parse((await readDownload(download)).toString("utf8"));
    assert.equal(data.version, "2.0");
    data.version = "audit-smoke";
    await page.locator("#jsonFile").setInputFiles({
      name: "audit-update.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
    });
    await page.waitForURL("**/#/");
    await hasText(".foot", /версия audit-smoke \(обновлённые\)/);
    await page.reload();
    await hasText(".foot", /версия audit-smoke/);
    await go("update");
    await page.locator("#jsonFile").setInputFiles({
      name: "audit-invalid.json", mimeType: "application/json", buffer: Buffer.from("{"),
    });
    await page.getByText("Не удалось прочитать файл", { exact: false }).waitFor();
    await hasText(".schips", /audit-smoke/);
    await page.locator("#resetDataBtn").click();
    await hasText("#resetDataBtn", /Точно сбросить/);
    await page.locator("#resetDataBtn").click();
    await hasText(".schips", /заводские/);
    await page.reload();
    await hasText(".schips", /Версия 2\.0/);
  });
  await verify("B11", "Synthetic PDF list, same-name replacement, persistence, viewer wrapper and deletion", async () => {
    await go("update");
    await hasText("#docList", /Пока нет загруженных PDF/);
    const put = async label => page.locator("#pdfFile").setInputFiles({
      name: "audit-fixture.pdf", mimeType: "application/pdf", buffer: fixturePdf(label),
    });
    await put("First local audit fixture");
    await page.getByText("audit-fixture.pdf", { exact: true }).waitFor();
    await put("Second local audit fixture");
    await page.getByText("Загружено PDF: 1", { exact: false }).waitFor();
    await page.reload();
    await page.getByText("audit-fixture.pdf", { exact: true }).waitFor();
    assert.equal(await page.locator("#docList .docrow").count(), 1);
    await page.getByRole("button", { name: "Открыть", exact: true }).click();
    await page.locator("iframe.docview").waitFor();
    assert.match(await page.locator("iframe.docview").getAttribute("src"), /^blob:/);
    const bytes = await page.locator("iframe.docview").evaluate(async iframe => (await fetch(iframe.src)).text());
    assert.match(bytes, /Second local audit fixture/);
    await go("update");
    const remove = page.locator("[data-act='docDel']");
    await remove.click();
    await hasText("[data-act='docDel']", /Точно/);
    await remove.click();
    await page.getByText("Пока нет загруженных PDF", { exact: true }).waitFor();
  });
  await verify("B12", "Clipboard copy of ingredient URL on loopback with granted permission", async () => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
    await go("base/Мука");
    await page.locator("[data-act='copyLink']").click();
    await page.getByText("Ссылка скопирована", { exact: false }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), page.url());
  });
  await verify("B13", "Offline search in an open tab and failure on fresh offline HTTP navigation", async () => {
    await go("");
    await context.setOffline(true);
    try {
      await page.locator("[data-act='searchPanel']").click();
      await page.locator("#searchInput").fill("мексиканская");
      await hasText("#searchResults", /Пицца Мексиканская/);
      const offlinePage = await context.newPage();
      try {
        await assert.rejects(offlinePage.goto(origin), /INTERNET_DISCONNECTED/);
      } finally {
        await offlinePage.close();
      }
    } finally {
      await context.setOffline(false);
    }
  });
  await verify("B14", "Page error check across prior scenarios", async () => assert.deepEqual(errors, []));
  await context.close();
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}

for (const result of results) console.log(JSON.stringify(result));
if (results.some(result => result.result === "FAIL")) process.exitCode = 1;

function fixturePdf(label) {
  const content = `BT /F1 14 Tf 50 100 Td (${label}) Tj ET\n`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 150] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}endstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f \n"];
  for (const [index, object] of objects.entries()) {
    offsets.push(`${String(pdf.length).padStart(10, "0")} 00000 n \n`);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  return Buffer.from(`${pdf}xref\n0 ${offsets.length}\n${offsets.join("")}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`);
}
