"use client";

import { CheckCircle2, KeyRound, Lock, PlugZap, ShieldCheck, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { post, put, usePoll } from "@/lib/api";
import { RISK_LABEL } from "@/lib/labels";
import type { Settings } from "@/lib/types";
import { Button, Card, ErrorBox, Loading, PageHeader, cx } from "@/components/ui";

export default function SettingsPage() {
  const { data, error, refresh } = usePoll<Settings>("/api/settings", 0);
  const [form, setForm] = useState<Partial<Settings>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (data)
      setForm({
        ai_provider: data.ai_provider,
        anthropic_model: data.anthropic_model,
        anthropic_effort: data.anthropic_effort,
        demo_step_delay: data.demo_step_delay,
        daily_budget_usd: data.daily_budget_usd,
        monthly_budget_usd: data.monthly_budget_usd,
      });
  }, [data]);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latency_ms?: number } | null>(null);
  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      setTestResult(await post<{ ok: boolean; message: string; latency_ms?: number }>("/api/settings/test-connection"));
    } catch (e) {
      setTestResult({ ok: false, message: e instanceof Error ? e.message : "Test başarısız" });
    } finally {
      setTesting(false);
    }
  };

  if (error && !data) return <div className="p-6"><ErrorBox message={error} onRetry={refresh} /></div>;
  if (!data) return <Loading />;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await put("/api/settings", form);
      await refresh();
      setMsg({ ok: true, text: "Ayarlar kaydedildi. Yeni görevler bu ayarlarla çalışır." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Kaydedilemedi" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-6">
      <PageHeader title="Ayarlar" subtitle="Yapay zekâ sağlayıcısı, model seçimi, API anahtarı yapılandırması ve güvenlik izinleri." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Yapay zekâ sağlayıcısı">
          <div className="space-y-2">
            {([
              ["mock", "Demo modu (sahte ajanlar)", "API anahtarı gerekmez. Kural tabanlı şablon çıktılar üretir; araçlar gerçekten çalışır. Ücretsiz."],
              ["anthropic", "Anthropic Claude API", "Gerçek yapay zekâ yanıtları. Backend'de ANTHROPIC_API_KEY gerekir; kullanım ücretlidir."],
            ] as const).map(([val, label, desc]) => (
              <label key={val} className={cx("flex cursor-pointer gap-3 rounded-xl p-3 ring-1 transition", form.ai_provider === val ? "bg-accent/10 ring-accent/40" : "bg-white/[0.02] ring-white/10 hover:bg-white/[0.04]")}>
                <input type="radio" name="provider" className="mt-1 !w-auto" checked={form.ai_provider === val} onChange={() => setForm({ ...form, ai_provider: val })} />
                <span>
                  <span className="block text-sm font-medium text-white">{label}</span>
                  <span className="block text-xs text-slate-400">{desc}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label>Claude modeli</label>
              <select value={form.anthropic_model} onChange={(e) => setForm({ ...form, anthropic_model: e.target.value })} className="mt-1">
                {data.available_models.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label>Efor (effort)</label>
              <select value={form.anthropic_effort} onChange={(e) => setForm({ ...form, anthropic_effort: e.target.value })} className="mt-1">
                {data.available_efforts.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label>Demo adım gecikmesi (sn) — 3D ofiste çalışmayı izlemek için</label>
              <input type="number" step={0.1} min={0} max={10} value={form.demo_step_delay ?? 0} onChange={(e) => setForm({ ...form, demo_step_delay: Number(e.target.value) })} className="mt-1" />
            </div>
            <div>
              <label htmlFor="daily-budget">Günlük harcama limiti ($, 0 = sınırsız)</label>
              <input id="daily-budget" type="number" step={0.5} min={0} value={form.daily_budget_usd ?? 0} onChange={(e) => setForm({ ...form, daily_budget_usd: Number(e.target.value) })} className="mt-1" />
            </div>
            <div>
              <label htmlFor="monthly-budget">Aylık harcama limiti ($, 0 = sınırsız)</label>
              <input id="monthly-budget" type="number" step={1} min={0} value={form.monthly_budget_usd ?? 0} onChange={(e) => setForm({ ...form, monthly_budget_usd: Number(e.target.value) })} className="mt-1" />
            </div>
            <p className="col-span-2 text-xs text-slate-500">Limit dolunca Claude'a istek gönderilmez ve görev açıklamalı şekilde durur. Anthropic Console'daki limite ek bir güvenlik katmanıdır.</p>
          </div>
          {msg && <div className={cx("mt-4 rounded-xl p-3 text-sm", msg.ok ? "bg-emerald-400/10 text-emerald-200" : "bg-rose-500/10 text-rose-200")}>{msg.text}</div>}
          <Button className="mt-4" loading={busy} onClick={save}>Kaydet</Button>
        </Card>

        <Card title={<span className="flex items-center gap-2"><KeyRound className="h-4 w-4" /> API anahtarı yapılandırması</span>}>
          <div className={cx("flex items-center gap-2 rounded-xl p-3 text-sm", data.api_key_configured ? "bg-emerald-400/10 text-emerald-200" : "bg-white/5 text-slate-300")} data-testid="key-status">
            {data.api_key_configured ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {data.api_key_configured ? "ANTHROPIC_API_KEY backend'de tanımlı." : "ANTHROPIC_API_KEY tanımlı değil — uygulama demo modunda çalışır."}
          </div>
          <div className="mt-4 space-y-2 text-sm text-slate-300">
            <p>Güvenlik gereği API anahtarı <b>arayüzden girilmez</b>, veri tabanına yazılmaz ve tarayıcıya gönderilmez. Yalnızca backend ortam değişkeninde tutulur:</p>
            <pre className="rounded-xl bg-black/40 p-3 text-xs text-slate-200 ring-1 ring-white/10">{`# backend/.env
ANTHROPIC_API_KEY=sk-ant-...
CAFER_AI_PROVIDER=anthropic`}</pre>
            <p className="text-xs text-slate-400">Anahtarı ekledikten sonra backend'i yeniden başlatın. Not: Claude Code / Claude.ai aboneliği API kullanımını karşılamaz; API kullanımı console.anthropic.com üzerinden ayrıca faturalandırılır.</p>
            <p className="text-xs text-slate-400">Reddetme yedeği (server-side fallback): {data.fallback_enabled ? "açık" : "kapalı"} · Zamanlayıcı: {data.scheduler_running ? "çalışıyor" : "kapalı"}</p>
          </div>
          <div className="mt-4 border-t border-white/5 pt-4">
            <Button variant="ghost" loading={testing} disabled={!data.api_key_configured} onClick={runTest} data-testid="test-connection"
              title={data.api_key_configured ? "Claude'a çok küçük bir istek gönderir" : "Önce API anahtarını ekleyin"}>
              <PlugZap className="h-4 w-4" /> Bağlantıyı test et
            </Button>
            <p className="mt-1.5 text-xs text-slate-500">Seçili modele çok kısa bir istek gönderir; maliyeti genellikle 1 sentin altındadır ve Maliyet ekranına yazılır.</p>
            {testResult && (
              <div className={cx("mt-3 rounded-xl p-3 text-sm", testResult.ok ? "bg-emerald-400/10 text-emerald-200" : "bg-rose-500/10 text-rose-200")} data-testid="test-result">
                {testResult.message}{testResult.latency_ms != null && ` (${testResult.latency_ms} ms)`}
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Güvenlik ve izinler</span>} className="mt-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-400">Maks. görev derinliği</span><b className="text-white">{data.security.max_task_depth}</b></div>
            <div className="flex justify-between"><span className="text-slate-400">Görev başına maks. ajan</span><b className="text-white">{data.security.max_subtasks}</b></div>
            <div className="flex justify-between"><span className="text-slate-400">Görev başına maks. model çağrısı</span><b className="text-white">{data.security.max_llm_calls_per_task}</b></div>
            <div className="flex justify-between"><span className="text-slate-400">Ajan başına maks. araç adımı</span><b className="text-white">{data.security.max_tool_steps_per_agent}</b></div>
            <div className="flex justify-between gap-4"><span className="text-slate-400">Terminal komutları</span><b className="text-right text-emerald-300">{data.security.shell_commands}</b></div>
            <div>
              <div className="text-slate-400">İzinli çalışma klasörleri</div>
              {data.security.workspace_dirs.map((d) => <code key={d} className="mt-1 block break-all rounded bg-black/30 px-2 py-1 text-xs text-sky-200">{d}</code>)}
              <div className="mt-1 text-xs text-slate-500">Değiştirmek için backend/.env içinde CAFER_WORKSPACE_DIRS ayarlayın.</div>
            </div>
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Araç kataloğu</div>
            <div className="space-y-1.5">
              {data.tools.map((t) => (
                <div key={t.name} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs">
                  <code className="text-sky-200">{t.name}</code>
                  <span className={cx("flex items-center gap-1", t.requires_approval ? "text-amber-200" : "text-slate-400")}>
                    {t.requires_approval && <Lock className="h-3 w-3" />}{RISK_LABEL[t.risk]}{t.provider_side && " · Claude sunucu aracı"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
