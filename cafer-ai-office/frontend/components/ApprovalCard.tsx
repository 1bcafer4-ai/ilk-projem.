"use client";

import { Check, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { post } from "@/lib/api";
import { fmtDate } from "@/lib/labels";
import type { Approval } from "@/lib/types";
import { Button, ErrorBox, cx } from "./ui";

export function ApprovalCard({ ap, onDone }: { ap: Approval; onDone: () => void }) {
  const [busy, setBusy] = useState<"a" | "r" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const decide = async (approve: boolean) => {
    setBusy(approve ? "a" : "r");
    setError(null);
    try {
      await post(`/api/approvals/${ap.id}/${approve ? "approve" : "reject"}`, {});
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Karar kaydedilemedi");
    } finally {
      setBusy(null);
    }
  };
  const args = ap.details.arguments ?? {};
  return (
    <div className="rounded-2xl border border-amber-400/30 bg-amber-400/[0.06] p-4" data-testid={`approval-${ap.id}`}>
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
        <div className="min-w-0 flex-1">
          <div className="font-medium text-amber-100">{ap.summary}</div>
          <div className="mt-0.5 text-xs text-amber-200/70">Araç: <code>{ap.action_type}</code> · Görev #{ap.root_task_id} · {fmtDate(ap.created_at)}</div>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs text-amber-200/80">İşlem ayrıntıları</summary>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-[11px] text-slate-300">{JSON.stringify(args, null, 2)}</pre>
          </details>
          {error && <div className="mt-2"><ErrorBox message={error} /></div>}
        </div>
      </div>
      {ap.status === "PENDING" ? (
        <div className="mt-3 flex gap-2">
          <Button variant="success" loading={busy === "a"} disabled={!!busy} onClick={() => decide(true)} data-testid="approve-btn"><Check className="h-4 w-4" /> Onayla</Button>
          <Button variant="danger" loading={busy === "r"} disabled={!!busy} onClick={() => decide(false)} data-testid="reject-btn"><X className="h-4 w-4" /> Reddet</Button>
        </div>
      ) : (
        <div className={cx("mt-3 text-sm font-semibold", ap.status === "APPROVED" ? "text-emerald-300" : "text-rose-300")}>
          {ap.status === "APPROVED" ? "Onaylandı" : "Reddedildi"} · {fmtDate(ap.decided_at)}
        </div>
      )}
    </div>
  );
}
