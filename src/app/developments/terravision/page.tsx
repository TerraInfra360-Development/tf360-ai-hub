"use client";

/**
 * TerraVision - what to learn (Suraj, 8 Dec 2026; in the AI Hub, 11 Dec 2026).
 *
 * The weekly learn report, read by the AI service with its own credentials
 * (/v1/admin/terravision/learn-report), so no developer needs the live
 * database to see it. Every TerraVision talk is logged to the Q&A log; this
 * page groups what went wrong:
 *   1. words the brain did not understand
 *   2. questions skipped or answered with "what?"
 *   3. questions asked twice in one talk
 *   4. requirements that got no plan, by reason
 *   5. change requests that were refused, by reason
 * and the Numbers for the Work log (before / after each week's fixes).
 */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDirectorAuth } from "@/lib/adminAuth";
import { getTerraVisionLearnReport, type TvLearnReport } from "@/lib/aiAdmin";

const card: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  borderRadius: 12,
  background: "#fff",
  padding: 16,
};
const th: React.CSSProperties = { padding: "10px 12px" };
const td: React.CSSProperties = { padding: "8px 12px", verticalAlign: "top" };

function Section({ n, title, empty, children }: { n: string; title: string; empty: boolean; children: React.ReactNode }) {
  return (
    <div style={{ margin: "22px 0" }}>
      <h2 style={{ fontSize: 15, fontWeight: 900, margin: "0 0 8px" }}>
        {n ? `${n}. ` : ""}
        {title}
      </h2>
      <div style={{ ...card, padding: 0, overflow: "hidden" }}>
        {empty ? (
          <div style={{ padding: 18, fontSize: 13, color: "#64748b", textAlign: "center" }}>None in this period.</div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
      <thead style={{ background: "#f8fafc" }}>
        <tr style={{ textAlign: "left", color: "#64748b" }}>
          {head.map((h) => (
            <th key={h} style={th}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} style={{ borderTop: "1px solid #f1f5f9" }}>
            {r.map((c, j) => (
              <td key={j} style={td}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function questionLabel(q: { about?: string; question?: string }): string {
  const about = String(q.about || "");
  return about.includes(" ") ? about : `${String(q.question || "").slice(0, 80)} (${about})`;
}

export default function TerraVisionLearnPage() {
  const router = useRouter();
  const { user, isAdmin, loading } = useDirectorAuth();
  const [days, setDays] = useState(7);
  const [rep, setRep] = useState<TvLearnReport | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const reload = useCallback(async (d: number) => {
    setBusy(true);
    setError("");
    const res = await getTerraVisionLearnReport(d);
    if (res.ok) setRep(res.data);
    else setError(res.message);
    setBusy(false);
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
    void reload(days);
  }, [user, isAdmin, loading, router, reload, days]);

  const copy = async (what: "numbers" | "report") => {
    if (!rep) return;
    const text =
      what === "numbers"
        ? `TerraVision numbers (${rep.title})\n` +
          Object.entries(rep.numbers)
            .map(([k, v]) => `- ${k}: ${v}`)
            .join("\n")
        : rep.markdown;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what === "numbers" ? "Numbers copied" : "Report copied");
    } catch {
      setCopied("Could not copy - select the text instead");
    }
    setTimeout(() => setCopied(""), 2500);
  };

  if (loading || !user || !isAdmin) {
    return <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading…</div>;
  }

  const btn = (active: boolean): React.CSSProperties => ({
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
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 900, margin: 0 }}>TerraVision - what to learn</h1>
          <div style={{ fontSize: 13, color: "#64748b" }}>
            From every real talk: what the brain missed, where customers got stuck, and why plans or changes were refused.
          </div>
        </div>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <Link href="/developments/terravision/learning" style={{ fontSize: 13, fontWeight: 800, color: "#7c3aed" }}>
            TerraVision learning →
          </Link>
          <Link href="/developments" style={{ fontSize: 13, fontWeight: 700, color: "#334155" }}>
            ← AI Developments
          </Link>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap", alignItems: "center" }}>
        {[7, 14, 30].map((d) => (
          <button key={d} onClick={() => setDays(d)} style={btn(days === d)}>
            Last {d} days
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button onClick={() => void copy("numbers")} style={btn(false)} disabled={!rep}>
          Copy numbers for the Work log
        </button>
        <button onClick={() => void copy("report")} style={btn(false)} disabled={!rep}>
          Copy the whole report
        </button>
        {copied && <span style={{ fontSize: 12, fontWeight: 800, color: "#166534" }}>{copied}</span>}
      </div>

      {error && (
        <div style={{ margin: "14px 0", padding: 10, background: "#fee2e2", color: "#b91c1c", borderRadius: 8, fontSize: 13, fontWeight: 700 }}>
          {error}
        </div>
      )}

      {busy && !rep ? (
        <div style={{ color: "#64748b", fontSize: 13 }}>Reading the TerraVision log…</div>
      ) : rep ? (
        <>
          <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8 }}>
            {rep.rows} log rows, {rep.title}
            {busy ? " - refreshing…" : ""}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 10 }}>
            {Object.entries(rep.numbers).map(([k, v]) => (
              <div key={k} style={card}>
                <div style={{ fontSize: 22, fontWeight: 900 }}>{v}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>{k}</div>
              </div>
            ))}
          </div>

          <Section n="1" title="Words the brain did not understand" empty={rep.words.length === 0}>
            <Table
              head={["Words", "Times", "Said as", "To the question"]}
              rows={rep.words.map((w) => [<b key="w">{w.words}</b>, w.times, w.said || "", w.question || ""])}
            />
          </Section>

          <Section n="2" title={'Questions skipped or answered with "what?"'} empty={rep.unclear.length === 0}>
            <Table
              head={["Question", "Asked", "Skipped", '"What?"', "Customers said"]}
              rows={rep.unclear.map((q) => [questionLabel(q), q.asked, q.skipped, q.confused, q.examples.join("; ")])}
            />
          </Section>

          <Section n="3" title="Questions asked twice in one talk" empty={rep.twice.length === 0}>
            <Table
              head={["Question", "Talks", "Times asked"]}
              rows={rep.twice.map((t) => [questionLabel(t), t.talks, t.times])}
            />
          </Section>

          <Section n="4" title="Requirements that got no plan, by reason" empty={rep.noPlan.length === 0}>
            <Table
              head={["Reason", "Briefs", "Rules most often missed", "The designer says", "For example"]}
              rows={rep.noPlan.map((g) => [
                g.reason,
                <b key="c">{g.count}</b>,
                g.rules.map((r) => `${r.rule} (${r.times})`).join(", "),
                g.designer.map((d) => `${d.says} (${d.times})`).join("; "),
                g.examples.join("; "),
              ])}
            />
          </Section>

          <Section n="5" title="Change requests that were refused, by reason" empty={rep.refused.length === 0}>
            <Table
              head={["Reason", "Times", "Asked as"]}
              rows={rep.refused.map((g) => [g.reason, <b key="c">{g.count}</b>, g.examples.join("; ")])}
            />
          </Section>

          {rep.left.length > 0 && (
            <Section n="" title="Where customers left a talk (a question unanswered for 30 minutes)" empty={false}>
              <Table head={["Question", "Times"]} rows={rep.left.map((l) => [l.about, l.times])} />
            </Section>
          )}

          {rep.notDrawn.length > 0 && (
            <Section n="" title="Asked for, not drawn yet" empty={false}>
              <Table head={["Item", "Times"]} rows={rep.notDrawn.map((x) => [x.item, x.times])} />
            </Section>
          )}

          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 10 }}>
            Every week: open this report, fix the top failures, then write the before and after numbers in the Work log.
          </div>
        </>
      ) : null}
    </div>
  );
}
