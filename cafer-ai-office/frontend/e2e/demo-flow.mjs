// CAFER AI OFFICE — uçtan uca demo akışı testi (Playwright, demo modu).
// Kullanım: backend (8000) ve frontend (3000) çalışırken:  node e2e/demo-flow.mjs
// Ortam değişkenleri: BASE_URL (varsayılan http://127.0.0.1:3000), SHOTS (ekran görüntüsü klasörü, isteğe bağlı)
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("Playwright bulunamadı. Kurulum: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let failures = 0;
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`✔ ${name}`);
  } catch (e) {
    failures++;
    console.error(`✘ ${name}\n   ${e.message.split("\n")[0]}`);
  }
};
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const shot = async (page, name) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));

await step("3D ofis açılıyor ve 6 departman görünüyor", async () => {
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.waitForSelector("canvas", { timeout: 20000 });
  for (const d of ["beyin", "arastirma", "finans", "ogrenme", "yasam", "teknoloji"]) {
    await page.waitForSelector(`[data-testid=room-label-${d}]`, { timeout: 10000 });
  }
  const offline = await page.textContent("[data-testid=legend-OFFLINE]");
  expect(/14/.test(offline), `Çevrimdışı ajan sayısı 14 olmalı: ${offline}`);
  await page.waitForTimeout(1500);
  await shot(page, "01-office");
});

await step("Departmana tıklayınca detay paneli açılıyor", async () => {
  await page.click("[data-testid=room-label-finans]");
  await page.waitForSelector("[data-testid=side-panel]");
  expect((await page.textContent("[data-testid=panel-dept-name]")) === "Finans", "Panel Finans göstermeli");
  await page.getByText("Zeynep").first().click();
  await page.waitForSelector("[data-testid=panel-agent-name]");
  await page.waitForTimeout(1200);
  await shot(page, "02-dept-panel");
  await page.click("[data-testid=reset-camera]");
});

let taskUrl;
await step("Görev Merkezi'nden yeni görev oluşturuluyor", async () => {
  await page.goto(BASE + "/tasks?new=1", { waitUntil: "networkidle" });
  await page.fill("#title", "Aylık bütçe planı ve yatırım stratejisi hazırla");
  await page.fill("#desc", "Maaşım 45000 TL, kira 15000. 45000-15000 kalan ne kadar?");
  await page.click("[data-testid=submit-task]");
  await page.waitForURL(/\/tasks\/\d+$/, { timeout: 10000 });
  taskUrl = page.url();
});

await step("Koordinatör görevi uygun ajanlara atıyor ve ajanlar çalışıyor", async () => {
  await page.waitForSelector("[data-testid=routing-reason]", { timeout: 15000 });
  const reason = await page.textContent("[data-testid=routing-reason]");
  expect(/Finans/.test(reason), `Finans'a yönlendirilmeli: ${reason}`);
  await page.waitForSelector("[data-testid=subtask]");
  await shot(page, "03-task-running");
});

await step("Çalışırken 3D ofiste ajan ÇALIŞIYOR durumunda görünüyor", async () => {
  const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p2.goto(BASE + "/", { waitUntil: "networkidle" });
  await p2.waitForSelector("canvas");
  // ofis açıkken yeni bir görev gönder ve ajanın sahnede çalışmaya başlamasını bekle
  await p2.evaluate(() =>
    fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Haftalık Power BI çalışma planı ve yatırım bütçesi hazırla" }),
    }),
  );
  await p2.waitForFunction(() => {
    const el = document.querySelector("[data-testid=legend-WORKING] b");
    return el && Number(el.textContent) >= 1;
  }, null, { timeout: 15000 });
  await p2.waitForTimeout(800);
  await shot(p2, "04-office-working");
  await p2.close();
});

await step("Görev tamamlanıyor ve sonuç raporu görünüyor", async () => {
  await page.goto(taskUrl, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid=task-output]", { timeout: 40000 });
  const out = await page.textContent("[data-testid=task-output]");
  expect(out.includes("Koordinatör Raporu"), "Rapor başlığı yok");
  expect(out.includes("30000"), "Hesap makinesi sonucu (30000) raporda olmalı");
  expect(out.includes("DEMO MODU"), "Demo uyarısı görünmeli");
  const status = await page.textContent("[data-testid=task-status]");
  expect(status.includes("Tamamlandı"), `Durum Tamamlandı olmalı: ${status}`);
  await shot(page, "05-task-completed");
});

await step("Onay gerektiren işlem: onay ekranından onaylanıyor", async () => {
  await page.goto(BASE + "/tasks?new=1", { waitUntil: "networkidle" });
  await page.fill("#title", "Python ile not uygulaması taslağı yaz ve dosyaya kaydet");
  await page.selectOption("#dept", "teknoloji");
  await page.click("[data-testid=submit-task]");
  await page.waitForURL(/\/tasks\/\d+$/);
  const url = page.url();
  await page.waitForSelector("[data-testid=approve-btn]", { timeout: 30000 });
  await page.goto(BASE + "/approvals", { waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid=approve-btn]");
  await shot(page, "06-approvals");
  await page.click("[data-testid=approve-btn]");
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelector("[data-testid=task-status]")?.textContent?.includes("Tamamlandı"), null, { timeout: 30000 });
  const body = await page.textContent("body");
  expect(body.includes("Dosya yazıldı"), "Onay sonrası dosya yazma sonucu görünmeli");
});

await step("Görev geçmişi listeleniyor", async () => {
  await page.goto(BASE + "/tasks", { waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid=task-list]");
  const n = await page.locator("[data-testid=task-list] a").count();
  expect(n >= 2, `En az 2 görev olmalı, ${n} bulundu`);
});

await step("Yönetim paneli, departman ve ajan profili açılıyor", async () => {
  await page.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
  await page.getByText("Günlük faaliyetler").waitFor();
  await shot(page, "07-dashboard");
  await page.goto(BASE + "/departments/finans", { waitUntil: "networkidle" });
  await page.getByText("Görev geçmişi").waitFor();
  await page.goto(BASE + "/agents/butce-yoneticisi", { waitUntil: "networkidle" });
  await page.getByText("Sistem talimatları").waitFor();
  await page.getByText("calculator").first().waitFor();
  await shot(page, "08-agent-profile");
});

await step("Liste görünümü (WebGL yedeği) çalışıyor", async () => {
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.click("[data-testid=toggle-view]");
  await page.waitForSelector("[data-testid=office-list]");
});

await step("WebGL yokken otomatik liste görünümü", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (String(type).startsWith("webgl")) return null;
      return orig.call(this, type, ...rest);
    };
  });
  const p3 = await ctx.newPage();
  await p3.goto(BASE + "/", { waitUntil: "networkidle" });
  await p3.waitForSelector("[data-testid=office-list]", { timeout: 10000 });
  expect((await p3.locator("canvas").count()) === 0, "Canvas oluşturulmamalı");
  await shot(p3, "09-no-webgl");
  await ctx.close();
});

await step("Ayarlar: API anahtarı arayüze sızmıyor", async () => {
  await page.goto(BASE + "/settings", { waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid=key-status]");
  const html = await page.content();
  expect(!/sk-ant-[A-Za-z0-9]/.test(html), "Sayfada API anahtarı olmamalı");
});

await step("Görev sonucu Markdown olarak indiriliyor", async () => {
  await page.goto(taskUrl, { waitUntil: "networkidle" });
  const cost = await page.textContent("[data-testid=task-cost]");
  expect(cost.includes("Ücretsiz (demo)"), `Demo görev maliyeti 'Ücretsiz (demo)' olmalı: ${cost}`);
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("[data-testid=export-md] button")]);
  expect(/^gorev-\d+\.md$/.test(download.suggestedFilename()), `Dosya adı: ${download.suggestedFilename()}`);
  const p = await download.path();
  const { readFileSync } = await import("node:fs");
  const md = readFileSync(p, "utf-8");
  expect(md.includes("## Sonuç") && md.includes("Koordinatör Raporu"), "Markdown içeriği eksik");
});

await step("Maliyet ekranı açılıyor (demo modunda $0)", async () => {
  await page.goto(BASE + "/costs", { waitUntil: "networkidle" });
  await page.getByText("Günlük harcama (son 30 gün)").waitFor();
  await page.getByText("Şu an demo modundasınız").waitFor();
  expect((await page.locator("svg[role=img]").count()) === 1, "Harcama grafiği çizilmeli");
  await shot(page, "10-costs");
});

await step("Departman performans grafiği ve tablo görünümü", async () => {
  await page.goto(BASE + "/departments/finans", { waitUntil: "networkidle" });
  await page.getByText("Son 14 günde tamamlanan görevler").waitFor();
  await page.locator("svg[role=img] rect[tabindex='0']").last().hover();
  await page.getByRole("button", { name: "Tablo" }).click();
  await page.locator("table td").first().waitFor();
  await page.getByRole("button", { name: "Grafik" }).click();
  await page.locator("svg[role=img]").waitFor();
  await shot(page, "11-dept-chart");
});

await step("Ayarlar: bütçe limiti kaydediliyor, anahtarsız test düğmesi kapalı", async () => {
  await page.goto(BASE + "/settings", { waitUntil: "networkidle" });
  expect(await page.isDisabled("[data-testid=test-connection]"), "Anahtar yokken test düğmesi kapalı olmalı");
  await page.fill("#daily-budget", "2.5");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await page.getByText("Ayarlar kaydedildi").waitFor();
  const s = await page.evaluate(async () => (await fetch("/api/settings")).json());
  expect(s.daily_budget_usd === 2.5, `Günlük limit 2.5 olmalı: ${s.daily_budget_usd}`);
  await page.fill("#daily-budget", "0");
  await page.getByRole("button", { name: "Kaydet" }).click();
});

await step("Sayfa hatası (JS exception) yok", async () => {
  expect(pageErrors.length === 0, pageErrors.join(" | "));
});

await browser.close();
console.log(failures ? `\n${failures} adım BAŞARISIZ` : "\nTüm adımlar başarılı.");
process.exit(failures ? 1 : 0);
