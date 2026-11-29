"use client";

import { useState } from "react";
import { usePoll } from "@/lib/api";
import type { Approval } from "@/lib/types";
import { Card, Empty, ErrorBox, Loading, PageHeader, cx } from "@/components/ui";
import { ApprovalCard } from "@/components/ApprovalCard";

export default function ApprovalsPage() {
  const [tab, setTab] = useState<"PENDING" | "ALL">("PENDING");
  const { data, error, refresh } = usePoll<Approval[]>(`/api/approvals?status=${tab}`, 2000);
  return (
    <div className="mx-auto max-w-4xl p-6">
      <PageHeader
        title="Onay Bekleyen İşlemler"
        subtitle="Dosya yazma/silme, e-posta, harici sistem işlemleri gibi riskli adımlar siz onaylamadan çalıştırılmaz."
        action={
          <div className="flex gap-1 rounded-xl bg-white/5 p-1 text-xs">
            {(["PENDING", "ALL"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={cx("rounded-lg px-3 py-1.5", tab === t ? "bg-accent/20 text-white" : "text-slate-400")}>
                {t === "PENDING" ? "Bekleyenler" : "Tüm geçmiş"}
              </button>
            ))}
          </div>
        }
      />
      {error && !data && <ErrorBox message={error} onRetry={refresh} />}
      {!data ? !error && <Loading /> : data.length ? (
        <div className="space-y-3">{data.map((ap) => <ApprovalCard key={ap.id} ap={ap} onDone={refresh} />)}</div>
      ) : (
        <Card><Empty>{tab === "PENDING" ? "Onay bekleyen işlem yok. 🎉" : "Henüz onay kaydı yok."}</Empty></Card>
      )}
    </div>
  );
}
