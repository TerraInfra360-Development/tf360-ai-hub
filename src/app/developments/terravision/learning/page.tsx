"use client";

/**
 * TerraVision learning (requirement section 9, 14 Dec 2026).
 *
 * Every talk is recorded (no phone numbers or e-mails) and the learning job
 * proposes concrete changes from it: words the brain should understand, new
 * room types with sizes customers gave, what most customers choose, questions
 * to reword, advice to ask later, notes for the engineers. Each proposal shows
 * its evidence and the exact change (a patch to the learned overlay, never to
 * code). Nothing reaches a customer until a director approves it here; every
 * applied change can be reverted with one click. New proposals are also
 * e-mailed (a daily digest; high-risk ones at once).
 */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDirectorAuth } from "@/lib/adminAuth";
import {
  approveTvLearn,
  getTvLearnHistory,
  listTvLearnProposals,
  rejectTvLearn,
  revertTvLearn,
  runTvLearn,
  type TvLearnHistoryRow,
  type TvLearnProposal,
  type TvLearnStatus,
  type TvOverlayInfo,
} from "@/lib/tvLearning";

const card: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  borderRadius: 12,
  background: "#fff",
  padding: 16,
};

const KIND_LABEL: Record<string, string> = {
  word: "Words",
  room: "Room type",
  preference: "Preference",
  reword: "Rewording",
  advice: "Advice order",
  note: "Engineers' note",
};

const RISK_STYLE: Record<string, React.CSSProperties> = {
  high: { background: "#fee2e2", color: "#b91c1c" },
  medium: { background: "#fef3c7", color: "#92400e" },
  low: { background: "#dcfce7", color: "#166534" },
};

const STATUS_STYLE: Record<string, React.CSSProperties> = {
  proposed: { background: "#e0e7ff", color: "#3730a3" },
  applied: { background: "#dcfce7", color: "#166534" },
  rejected: { background: "#f1f5f9", color: "#475569" },
  reverted: { background: "#fae8ff", color: "#86198f" },
};

const pill = (s: React.CSSProperties): React.CSSProperties => ({
  ...s,
  borderRadius: 999,
  padding: "2px 10px",
  fontSize: 11,
  fontWeight: 800,
  whiteSpace: "nowrap",
});

function when(ms?: number): string {
  if (!ms) return "";
  return new Date(ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
}

/** The evidence numbers and lists, in plain rows. */
function Evidence({ ev }: { ev: TvLearnProposal["evidence"] }) {
  const nums = Object.entries(ev).filter(([, v]) => typeof v === "number");
  const text = Object.entries(ev).filter(([k, v]) => typeof v === "string" && v && k !== "question");
  const lists = Object.entries(ev).filter(([k, v]) => Array.isArray(v) && v.length > 0 && k !== "examples");
  const question = typeof ev.question === "string" ? ev.question : "";
  return (
    <div style={{ fontSize: 12.5, color: "#334155", display: "grid", gap: 6 }}>
      {nums.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {nums.map(([k, v]) => (
            <span key={k}>
              <b>{String(v)}</b> <span style={{ color: "#64748b" }}>{k}</span>
            </span>
          ))}
        </div>
      )}
      {question && (
        <div>
          <span style={{ color: "#64748b" }}>Question: </span>
          {question}
        </div>
      )}
      {text.map(([k, v]) => (
        <div key={k}>
          <span style={{ color: "#64748b" }}>{k}: </span>
          {String(v)}
        </div>
      ))}
      {lists.map(([k, v]) => (
        <div key={k} style={{ overflowWrap: "anywhere" }}>
          <span style={{ color: "#64748b" }}>{k}: </span>
          {(v as unknown[])
            .map((x) =>
              typeof x === "object" && x !== null
                ? Object.values(x as Record<string, unknown>).map(String).join(" · ")
                : String(x)
            )
            .join("; ")}
        </div>
      ))}
      {(ev.examples || []).length > 0 && (
        <div>
          <div style={{ color: "#64748b" }}>Examples (phone numbers and e-mails blanked):</div>
          <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
            {(ev.examples || []).map((e, i) => (
              <li key={i} style={{ overflowWrap: "anywhere" }}>
                {e}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProposalCard({
  p,
  focus,
  busy,
  onAct,
}: {
  p: TvLearnProposal;
  focus: boolean;
  busy: boolean;
  onAct: (p: TvLearnProposal, act: "approve" | "reject" | "revert", note: string, text?: string) => void;
}) {
  const reword = p.kind === "reword";
  const first = (p.change.patches[0]?.value || {}) as { from?: string; to?: string };
  const [note, setNote] = useState("");
  const [text, setText] = useState(first.to || first.from || "");
  const [showPatch, setShowPatch] = useState(false);

  const btn = (bg: string, fg: string): React.CSSProperties => ({
    borderRadius: 8,
    padding: "7px 14px",
    fontSize: 13,
    fontWeight: 800,
    cursor: busy ? "default" : "pointer",
    border: "1px solid " + bg,
    background: bg,
    color: fg,
    opacity: busy ? 0.6 : 1,
  });

  return (
    <div
      id={`p-${p.id}`}
      style={{ ...card, borderColor: focus ? "#7c3aed" : "#e2e8f0", boxShadow: focus ? "0 0 0 2px #ddd6fe" : "none" }}
    >
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span style={pill({ background: "#f1f5f9", color: "#334155" })}>{KIND_LABEL[p.kind] || p.kind}</span>
        <span style={pill(RISK_STYLE[p.risk] || {})}>{p.risk} risk</span>
        <span style={pill(STATUS_STYLE[p.status] || {})}>{p.status}</span>
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 11, color: "#94a3b8" }}>{when(p.updatedAt || p.createdAt)}</span>
      </div>
      <div style={{ fontSize: 15, fontWeight: 900, margin: "8px 0 4px", overflowWrap: "anywhere" }}>{p.title}</div>
      <div style={{ fontSize: 13, color: "#0f172a", marginBottom: 10, overflowWrap: "anywhere" }}>{p.change.what}</div>
      <Evidence ev={p.evidence} />

      <div style={{ marginTop: 10 }}>
        <button
          onClick={() => setShowPatch((s) => !s)}
          style={{ border: 0, background: "none", color: "#7c3aed", fontWeight: 800, fontSize: 12, cursor: "pointer", padding: 0 }}
        >
          {showPatch ? "Hide the exact change" : "Show the exact change"}
        </button>
        {showPatch && (
          <pre
            style={{
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              padding: 10,
              fontSize: 11.5,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              margin: "6px 0 0",
            }}
          >
            {JSON.stringify(p.change.patches, null, 2)}
          </pre>
        )}
      </div>

      {reword && p.status !== "applied" && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4 }}>
            The plainer words customers will see (replaces only this question&apos;s words):
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={600}
            style={{ width: "100%", boxSizing: "border-box", borderRadius: 8, border: "1px solid #cbd5e1", padding: 8, fontSize: 13 }}
          />
        </div>
      )}

      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", alignItems: "center" }}>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            maxLength={500}
            style={{ flex: "1 1 220px", minWidth: 0, borderRadius: 8, border: "1px solid #cbd5e1", padding: "7px 10px", fontSize: 13 }}
          />
          {(p.status === "proposed" || p.status === "rejected" || p.status === "reverted") && (
            <button
              disabled={busy}
              style={btn("#0f172a", "#fff")}
              onClick={() => onAct(p, "approve", note, reword ? text : undefined)}
            >
              {p.status === "proposed" ? "Approve" : "Approve again"}
            </button>
          )}
          {p.status === "proposed" && (
            <button disabled={busy} style={btn("#fff", "#b91c1c")} onClick={() => onAct(p, "reject", note)}>
              Reject
            </button>
          )}
          {p.status === "applied" && (
            <button disabled={busy} style={btn("#fff", "#86198f")} onClick={() => onAct(p, "revert", note)}>
              Revert
            </button>
          )}
      </div>

      {(p.history || []).length > 0 && (
        <div style={{ marginTop: 10, fontSize: 11.5, color: "#64748b" }}>
          {(p.history || [])
            .slice()
            .reverse()
            .map((h, i) => (
              <div key={i} style={{ overflowWrap: "anywhere" }}>
                {when(h.at)} · {h.action}
                {h.by ? ` by ${h.by}` : ""}
                {h.note ? ` · ${h.note}` : ""}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

const TABS: { id: TvLearnStatus | ""; label: string }[] = [
  { id: "proposed", label: "To check" },
  { id: "applied", label: "Live" },
  { id: "rejected", label: "Rejected" },
  { id: "reverted", label: "Reverted" },
  { id: "", label: "All" },
];

export default function TerraVisionLearningPage() {
  const router = useRouter();
  const { user, isAdmin, loading } = useDirectorAuth();
  const [tab, setTab] = useState<TvLearnStatus | "">("proposed");
  const [items, setItems] = useState<TvLearnProposal[]>([]);
  const [overlay, setOverlay] = useState<TvOverlayInfo | null>(null);
  const [mailTo, setMailTo] = useState("");
  const [smtp, setSmtp] = useState(true);
  const [history, setHistory] = useState<TvLearnHistoryRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [focus, setFocus] = useState("");

  const reload = useCallback(async (t: TvLearnStatus | "") => {
    setBusy(true);
    setError("");
    const [res, hist] = await Promise.all([listTvLearnProposals(t), getTvLearnHistory(100)]);
    if (res.ok) {
      setItems(res.data.proposals);
      setOverlay(res.data.overlay);
      setMailTo(res.data.mailTo);
      setSmtp(res.data.smtp);
    } else setError(res.message);
    if (hist.ok) setHistory(hist.data.history);
    setBusy(false);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = new URLSearchParams(window.location.search).get("id") || "";
    if (id) {
      setFocus(id);
      setTab("");
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!isAdmin) {
      router.replace("/access-denied");
      return;
    }
    void reload(tab);
  }, [user, isAdmin, loading, router, reload, tab]);

  useEffect(() => {
    if (!focus || busy) return;
    document.getElementById(`p-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focus, busy, items]);

  const act = async (p: TvLearnProposal, a: "approve" | "reject" | "revert", note: string, text?: string) => {
    if (a === "approve" && p.risk === "high") {
      const ok = window.confirm(
        `"${p.title}" touches sizes or rules. Approving makes it live for customers at once. Approve?`
      );
      if (!ok) return;
    }
    if (a === "revert" && !window.confirm(`Revert "${p.title}"? Customers stop getting it at once.`)) return;
    setBusy(true);
    setError("");
    const res =
      a === "approve"
        ? await approveTvLearn(p.id, { note, ...(text !== undefined ? { text } : {}) })
        : a === "reject"
          ? await rejectTvLearn(p.id, { note })
          : await revertTvLearn(p.id, { note });
    if (!res.ok) {
      setError(res.message);
      setBusy(false);
      return;
    }
    setMsg(a === "approve" ? "Approved: live now." : a === "reject" ? "Rejected." : "Reverted: no longer live.");
    setTimeout(() => setMsg(""), 3000);
    await reload(tab);
  };

  const runNow = async () => {
    setBusy(true);
    setError("");
    const res = await runTvLearn();
    if (!res.ok) {
      setError(res.message);
      setBusy(false);
      return;
    }
    setMsg(
      `Read ${res.data.rows} log rows: ${res.data.new} new, ${res.data.updated} refreshed` +
        (res.data.alerts ? `, ${res.data.alerts} high-risk mailed` : "")
    );
    setTimeout(() => setMsg(""), 5000);
    await reload(tab);
  };

  if (loading || !user || !isAdmin) {
    return <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading…</div>;
  }

  const tabBtn = (active: boolean): React.CSSProperties => ({
    borderRadius: 999,
    padding: "7px 16px",
    fontSize: 13,
    fontWeight: 800,
    cursor: "pointer",
    border: "1px solid",
    borderColor: active ? "#0f172a" : "#e2e8f0",
    background: active ? "#0f172a" : "#fff",
    color: active ? "#fff" : "#334155",
  });

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: 22, fontWeight: 900, margin: 0 }}>TerraVision learning</h1>
          <div style={{ fontSize: 13, color: "#64748b" }}>
            What the brain learned from customers&apos; talks. Nothing reaches a customer until you approve it; every
            change can be reverted with one click.
          </div>
        </div>
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <Link href="/developments/terravision" style={{ fontSize: 13, fontWeight: 800, color: "#7c3aed" }}>
            What to learn (report) →
          </Link>
          <Link href="/developments" style={{ fontSize: 13, fontWeight: 700, color: "#334155" }}>
            ← AI Developments
          </Link>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, margin: "16px 0", flexWrap: "wrap" }}>
        <div style={{ ...card, flex: "1 1 200px" }}>
          <div style={{ fontSize: 22, fontWeight: 900 }}>v{overlay?.version ?? 0}</div>
          <div style={{ fontSize: 12, color: "#64748b" }}>
            Learned changes live: {overlay?.applied.length ?? 0}
            {overlay?.updatedAt ? ` · since ${when(overlay.updatedAt)}` : ""}
          </div>
        </div>
        <div style={{ ...card, flex: "2 1 300px", fontSize: 12.5, color: "#334155" }}>
          New proposals are e-mailed to <b>{mailTo || "…"}</b>: a daily digest, and high-risk ones at once.
          {!smtp && (
            <div style={{ color: "#b91c1c", fontWeight: 800, marginTop: 4 }}>
              Mail is not set up on the AI service yet (SMTP settings): proposals show here only.
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, margin: "8px 0 16px", flexWrap: "wrap", alignItems: "center" }}>
        {TABS.map((t) => (
          <button key={t.label} onClick={() => setTab(t.id)} style={tabBtn(tab === t.id)}>
            {t.label}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button onClick={() => void runNow()} disabled={busy} style={tabBtn(false)}>
          Run the learning job now
        </button>
        {msg && <span style={{ fontSize: 12, fontWeight: 800, color: "#166534" }}>{msg}</span>}
      </div>

      {error && (
        <div style={{ margin: "14px 0", padding: 10, background: "#fee2e2", color: "#b91c1c", borderRadius: 8, fontSize: 13, fontWeight: 700 }}>
          {error}
        </div>
      )}

      {busy && items.length === 0 ? (
        <div style={{ color: "#64748b", fontSize: 13 }}>Reading the proposals…</div>
      ) : items.length === 0 ? (
        <div style={{ ...card, textAlign: "center", color: "#64748b", fontSize: 13 }}>Nothing here.</div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {items.map((p) => (
            <ProposalCard key={`${p.id}:${p.status}:${p.updatedAt}`} p={p} focus={focus === p.id} busy={busy} onAct={act} />
          ))}
        </div>
      )}

      <h2 style={{ fontSize: 15, fontWeight: 900, margin: "26px 0 8px" }}>History</h2>
      <div style={{ ...card, padding: 0, overflow: "hidden" }}>
        {history.length === 0 ? (
          <div style={{ padding: 18, fontSize: 13, color: "#64748b", textAlign: "center" }}>Nothing yet.</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead style={{ background: "#f8fafc" }}>
              <tr style={{ textAlign: "left", color: "#64748b" }}>
                <th style={{ padding: "10px 12px" }}>When</th>
                <th style={{ padding: "10px 12px" }}>What</th>
                <th style={{ padding: "10px 12px" }}>Proposal</th>
                <th style={{ padding: "10px 12px" }}>By</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={i} style={{ borderTop: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "8px 12px", whiteSpace: "nowrap", verticalAlign: "top" }}>{when(h.at)}</td>
                  <td style={{ padding: "8px 12px", verticalAlign: "top" }}>
                    {h.action}
                    {h.overlayVersion ? ` (v${h.overlayVersion})` : ""}
                  </td>
                  <td style={{ padding: "8px 12px", verticalAlign: "top", overflowWrap: "anywhere" }}>
                    {h.title}
                    {h.note ? <div style={{ color: "#64748b" }}>{h.note}</div> : null}
                  </td>
                  <td style={{ padding: "8px 12px", verticalAlign: "top", overflowWrap: "anywhere" }}>{h.by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
