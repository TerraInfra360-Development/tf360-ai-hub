"use client";

/**
 * TerraVision learning (requirement section 9, 14 Dec 2026): the AI service's
 * /v1/admin/terravision/learning/* endpoints. The learning job proposes; a
 * proposal reaches customers only when a director approves it here, and every
 * applied one can be reverted with one click. Same auth as every Hub call
 * (request() in aiAdmin.ts: Firebase ID token, active ai_admins doc).
 */
import { request } from "./aiAdmin";

export type TvLearnKind = "word" | "room" | "preference" | "reword" | "advice" | "note";
export type TvLearnStatus = "proposed" | "applied" | "rejected" | "reverted";
export type TvLearnRisk = "low" | "medium" | "high";

export type TvLearnPatch = { op: "add" | "replace" | "remove"; path: string; value?: unknown };

export type TvLearnStep = {
  at: number;
  action: string;
  by: string;
  note?: string;
  overlayVersion?: number;
};

export type TvLearnProposal = {
  id: string;
  kind: TvLearnKind;
  key: string;
  title: string;
  evidence: Record<string, unknown> & { examples?: string[] };
  change: { what: string; patches: TvLearnPatch[] };
  risk: TvLearnRisk;
  status: TvLearnStatus;
  needsText?: boolean;
  createdAt?: number;
  updatedAt?: number;
  appliedAt?: number;
  approvedBy?: string;
  overlayVersion?: number;
  mailedAt?: number;
  digestedAt?: number;
  history?: TvLearnStep[];
};

export type TvOverlayInfo = {
  version: number;
  updatedAt: number;
  updatedBy: string;
  applied: string[];
  counts: Record<string, number>;
};

export type TvLearnHistoryRow = TvLearnStep & { proposalId: string; kind: TvLearnKind; title: string };

export function listTvLearnProposals(status?: TvLearnStatus | "") {
  const q = status ? `?status=${encodeURIComponent(status)}` : "";
  return request<undefined, { proposals: TvLearnProposal[]; overlay: TvOverlayInfo; mailTo: string; smtp: boolean }>(
    `/v1/admin/terravision/learning/proposals${q}`,
    "GET"
  );
}

type Decision = { note?: string; text?: string };

export function approveTvLearn(id: string, body: Decision = {}) {
  return request<Decision, { proposal: TvLearnProposal; overlay: TvOverlayInfo }>(
    `/v1/admin/terravision/learning/proposals/${encodeURIComponent(id)}/approve`,
    "POST",
    body
  );
}

export function rejectTvLearn(id: string, body: Decision = {}) {
  return request<Decision, { proposal: TvLearnProposal }>(
    `/v1/admin/terravision/learning/proposals/${encodeURIComponent(id)}/reject`,
    "POST",
    body
  );
}

export function revertTvLearn(id: string, body: Decision = {}) {
  return request<Decision, { proposal: TvLearnProposal; overlay: TvOverlayInfo }>(
    `/v1/admin/terravision/learning/proposals/${encodeURIComponent(id)}/revert`,
    "POST",
    body
  );
}

export function runTvLearn(days?: number) {
  return request<{ days?: number }, { rows: number; new: number; updated: number; alerts: number; smtp: boolean }>(
    "/v1/admin/terravision/learning/run",
    "POST",
    days ? { days } : {}
  );
}

export function getTvLearnHistory(limit = 200) {
  return request<undefined, { history: TvLearnHistoryRow[]; overlay: TvOverlayInfo }>(
    `/v1/admin/terravision/learning/history?limit=${encodeURIComponent(String(limit))}`,
    "GET"
  );
}
