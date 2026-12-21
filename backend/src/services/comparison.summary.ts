import type { CollectionSnapshot } from "../models/Brand";
import { COMPLAINT_IDS, COMPLAINT_LABELS } from "../models/Complaint";
import type { Platform } from "../models/SocialPost";
import type { PlatformMetrics } from "../repositories/post.repository";
import type { SentimentCounts } from "./sentiment.summary";

const day = 86_400_000;
const sentimentGapPoints = 5;
const complaintGapPoints = 10;
const maxSnapshotAgeDays = 7;

export const COMPARED_THEMES = COMPLAINT_IDS.filter((id) => id !== "other" && id !== "unrelated").map((id) => ({
  id, label: COMPLAINT_LABELS[id],
}));

export interface Evidence { platform: string; url: string; text: string }

export interface BrandMetrics {
  id: string;
  name: string;
  isClient: boolean;
  posts: number | null;
  engagement: { views?: number; likes?: number; comments?: number };
  sentiment: SentimentCounts;
  sentimentByPlatform: ({ platform: string } & SentimentCounts)[];
  eligibleItems: number;
  complaints: Record<string, number>;
  platforms: PlatformMetrics[];
  timeline: { month: string; count: number }[];
  evidence: { positive: Evidence[]; negative: Evidence[]; complaints: Record<string, Evidence[]> };
}

export interface ComparisonRules { days: number; minLabelled: number; minComplaints: number; minCoverage: number }
export const DEFAULT_COMPARISON: ComparisonRules = { days: 30, minLabelled: 15, minComplaints: 8, minCoverage: 0.5 };

export interface Cohort {
  platforms: Platform[];
  startAt: Date | null;
  endAt: Date | null;
  participants: boolean[];
  basis: "common-platforms" | "unavailable";
}

export const usablePlatforms = (snapshot?: CollectionSnapshot) => snapshot?.sources
  .filter((source) => source.isSuccessful && !source.relevancePending).map(({ platform }) => platform) ?? [];

export function comparisonCohort(snapshots: (CollectionSnapshot | undefined)[], now: Date, rules = DEFAULT_COMPARISON): Cohort {
  const primary = snapshots[0];
  const primaryPlatforms = usablePlatforms(primary);
  const canUse = (snapshot?: CollectionSnapshot) => snapshot && +now - +snapshot.collectedAt <= maxSnapshotAgeDays * day && snapshot.collectedAt <= now;
  const participants = snapshots.map((sample) => Boolean(canUse(primary) && canUse(sample) && usablePlatforms(sample).some((platform) => primaryPlatforms.includes(platform))));
  const available = snapshots.flatMap((snapshot, index) => participants[index] && snapshot ? [snapshot] : []);
  const platforms = primaryPlatforms.filter((platform) => available.every((sample) => usablePlatforms(sample).includes(platform)));
  if (available.length < 2 || !platforms.length) {
    return { platforms: [], startAt: null, endAt: null, participants: snapshots.map(() => false), basis: "unavailable" };
  }
  const endAt = new Date(Math.min(...available.map(({ collectedAt }) => +collectedAt)));
  const startAt = new Date(Math.max(...available.map(({ collectedAt }) => +collectedAt - rules.days * day)));
  return { platforms, startAt, endAt, participants, basis: "common-platforms" };
}

export type Verdict = "ahead" | "behind" | "level" | "unknown";

export interface GapRow {
  metric: string;
  unit: "%";
  you: number | null;
  peers: number | null;
  delta: number | null;
  verdict: Verdict;
  sample: { you: number; peers: number; peerCount: number };
  evidence: Evidence[];
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const percent = (part: number, whole: number) => whole ? Math.round(100 * part / whole) : 0;
const average = (values: number[]) => values.length ? Math.round(sum(values) / values.length) : null;

export function describeBrand(metrics: BrandMetrics, rules = DEFAULT_COMPARISON) {
  const { positive, neutral, negative } = metrics.sentiment;
  const labelled = positive + neutral + negative;
  const coverage = metrics.eligibleItems ? labelled / metrics.eligibleItems : null;
  const sufficient = labelled >= rules.minLabelled && coverage !== null && coverage >= rules.minCoverage;
  const complaints = Object.fromEntries(Object.entries(metrics.complaints).filter(([id]) => id !== "unrelated"));
  return {
    ...metrics, complaints, labelled, coverage, sentimentSufficient: sufficient,
    complaintTotal: sum(Object.values(complaints)),
    positiveShare: labelled ? percent(positive, labelled) : null,
    neutralShare: labelled ? percent(neutral, labelled) : null,
    negativeShare: labelled ? percent(negative, labelled) : null,
  };
}
type Described = ReturnType<typeof describeBrand>;

function sentimentRows(you: Described, peers: Described[]): GapRow[] {
  return (["positive", "negative"] as const).map((label) => {
    const eligible = peers.filter((peer) => peer.sentimentSufficient);
    const key = `${label}Share` as const;
    const yours = you.sentimentSufficient ? you[key] : null;
    const theirs = average(eligible.flatMap((peer) => peer[key] ?? []));
    const delta = yours === null || theirs === null ? null : yours - theirs;
    const verdict = delta === null ? "unknown" : Math.abs(delta) < sentimentGapPoints ? "level"
      : (delta > 0) === (label === "positive") ? "ahead" : "behind";
    return {
      metric: label === "positive" ? "Positive public sentiment" : "Negative public sentiment",
      unit: "%", you: yours, peers: theirs, delta, verdict,
      sample: { you: you.labelled, peers: sum(eligible.map((peer) => peer.labelled)), peerCount: eligible.length },
      evidence: delta === null ? [] : [...you.evidence[label].slice(0, 1), ...eligible.flatMap((peer) => peer.evidence[label].slice(0, 1)).slice(0, 2)],
    };
  });
}

function complaintGaps(you: Described, peers: Described[], rules: ComparisonRules) {
  const qualified = (brand: Described) => brand.sentimentSufficient && brand.complaintTotal >= rules.minComplaints
    && brand.sentiment.negative > 0 && brand.complaintTotal / brand.sentiment.negative >= rules.minCoverage;
  const eligible = peers.filter(qualified);
  if (!qualified(you) || !eligible.length) return [];
  return COMPARED_THEMES.map(({ id, label }) => {
    const yours = percent(you.complaints[id] ?? 0, you.complaintTotal);
    const theirs = average(eligible.map((peer) => percent(peer.complaints[id] ?? 0, peer.complaintTotal)))!;
    const delta = yours - theirs;
    const verdict = delta >= complaintGapPoints ? "worse" as const : delta <= -complaintGapPoints ? "better" as const : "level" as const;
    return {
      id, label, you: yours, peers: theirs, delta, verdict,
      sample: { you: you.complaintTotal, peers: sum(eligible.map((peer) => peer.complaintTotal)), peerCount: eligible.length },
      evidence: [...(you.evidence.complaints[id] ?? []).slice(0, 1),
        ...eligible.flatMap((peer) => (peer.evidence.complaints[id] ?? []).slice(0, 1)).slice(0, 2)],
    };
  }).filter((gap) => gap.you > 0 || gap.peers > 0).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

export function buildComparison(you: BrandMetrics, peers: BrandMetrics[], rules = DEFAULT_COMPARISON) {
  const primary = describeBrand(you, rules);
  const compared = peers.map((peer) => describeBrand(peer, rules));
  const rows = sentimentRows(primary, compared);
  const complaints = complaintGaps(primary, compared, rules);
  const highlights = complaints.filter(({ verdict }) => verdict !== "level").slice(0, 3).map((gap) =>
    `${gap.label}: ${gap.you}% of primary organisation complaints and ${gap.peers}% across eligible peer organisations.`);
  return {
    brands: [primary, ...compared],
    gaps: { sentiment: rows, complaints, highlights },
    hasEnoughData: rows.some((row) => row.verdict !== "unknown") || complaints.length > 0,
  };
}
