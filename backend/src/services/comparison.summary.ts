import { COMPLAINT_IDS, COMPLAINT_LABELS } from "../models/Complaint";
import type { SentimentCounts } from "./sentiment.summary";

const MIN_LABELLED = 5;
const MIN_COMPLAINTS = 3;
const SENTIMENT_GAP_POINTS = 5;
const COMPLAINT_GAP_POINTS = 10;
const REACH_RATIO = 1.25;
const SHOWN_HIGHLIGHTS = 5;

/** "Other" is a catch-all and "unrelated" is noise, so neither is compared across brands. */
export const COMPARED_THEMES = COMPLAINT_IDS.filter((id) => id !== "other" && id !== "unrelated").map((id) => ({
  id,
  label: COMPLAINT_LABELS[id],
}));

export interface BrandMetrics {
  id: string;
  name: string;
  isClient: boolean;
  reach: number;
  posts: number;
  sentiment: SentimentCounts;
  complaints: Record<string, number>;
}

export type Verdict = "ahead" | "behind" | "level" | "unknown";

export interface GapRow {
  metric: string;
  unit: "%" | "x";
  you: number | null;
  peers: number | null;
  delta: number | null;
  verdict: Verdict;
}

const sumValues = (values: number[]) => values.reduce((total, value) => total + value, 0);
const percent = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

function average(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length === 0 ? null : Math.round(sumValues(known) / known.length);
}

/** Adds shares to a brand; sentiment shares stay null until enough items are labelled. */
export function describeBrand(metrics: BrandMetrics) {
  const { positive, neutral, negative } = metrics.sentiment;
  const labelled = positive + neutral + negative;
  const isEnough = labelled >= MIN_LABELLED;
  const complaints = Object.fromEntries(Object.entries(metrics.complaints).filter(([id]) => id !== "unrelated"));
  return {
    ...metrics,
    complaints,
    labelled,
    complaintTotal: sumValues(Object.values(complaints)),
    positiveShare: isEnough ? percent(positive, labelled) : null,
    negativeShare: isEnough ? percent(negative, labelled) : null,
  };
}

type Described = ReturnType<typeof describeBrand>;

function pointsRow(metric: string, you: number | null, peers: number | null, isHigherBetter: boolean): GapRow {
  if (you === null || peers === null) {
    return { metric, unit: "%", you, peers, delta: null, verdict: "unknown" };
  }
  const delta = you - peers;
  const isLevel = Math.abs(delta) < SENTIMENT_GAP_POINTS;
  const verdict = isLevel ? "level" : delta > 0 === isHigherBetter ? "ahead" : "behind";
  return { metric, unit: "%", you, peers, delta, verdict };
}

function reachRow(you: Described, peers: Described[]): GapRow {
  const peerReach = average(peers.map((peer) => peer.reach));
  if (peerReach === null || peerReach === 0) {
    return { metric: "Audience reach", unit: "x", you: you.reach, peers: peerReach, delta: null, verdict: "unknown" };
  }
  const ratio = you.reach / peerReach;
  const verdict = ratio >= REACH_RATIO ? "ahead" : ratio <= 1 / REACH_RATIO ? "behind" : "level";
  return { metric: "Audience reach", unit: "x", you: you.reach, peers: peerReach, delta: Math.round(ratio * 10) / 10, verdict };
}

function sentimentRows(you: Described, peers: Described[]): GapRow[] {
  return [
    pointsRow("Positive sentiment", you.positiveShare, average(peers.map((peer) => peer.positiveShare)), true),
    pointsRow("Negative sentiment", you.negativeShare, average(peers.map((peer) => peer.negativeShare)), false),
    reachRow(you, peers),
  ];
}

/** Complaint themes as a share of each brand's complaints; biggest over-index first. */
function complaintGaps(you: Described, peers: Described[]) {
  const comparable = peers.filter((peer) => peer.complaintTotal >= MIN_COMPLAINTS);
  if (you.complaintTotal < MIN_COMPLAINTS || comparable.length === 0) {
    return [];
  }
  return COMPARED_THEMES.map(({ id }) => id)
    .map((id) => {
      const yours = percent(you.complaints[id] ?? 0, you.complaintTotal);
      const theirs = average(comparable.map((peer) => percent(peer.complaints[id] ?? 0, peer.complaintTotal))) ?? 0;
      const delta = yours - theirs;
      const verdict = delta >= COMPLAINT_GAP_POINTS ? "worse" : delta <= -COMPLAINT_GAP_POINTS ? "better" : "level";
      return { id, label: COMPLAINT_LABELS[id], you: yours, peers: theirs, delta, verdict };
    })
    .filter((gap) => gap.you > 0 || gap.peers > 0)
    .sort((a, b) => b.delta - a.delta);
}

const signed = (delta: number) => `${delta > 0 ? "+" : ""}${delta}`;

function highlightFor(row: GapRow): string | null {
  if (row.verdict !== "ahead" && row.verdict !== "behind") {
    return null;
  }
  if (row.unit === "x") {
    return `Audience reach is ${row.delta}x the competitor average (${row.verdict}).`;
  }
  return `${row.metric}: ${row.you}% vs ${row.peers}% for competitors (${signed(row.delta!)} pts, ${row.verdict}).`;
}

function buildHighlights(rows: GapRow[], gaps: ReturnType<typeof complaintGaps>) {
  const worst = gaps.find((gap) => gap.verdict === "worse");
  const best = [...gaps].reverse().find((gap) => gap.verdict === "better");
  return [
    ...rows.map(highlightFor),
    worst && `${worst.label} is ${worst.you}% of your complaints vs ${worst.peers}% for competitors: a gap to fix.`,
    best && `You lead on ${best.label}: ${best.you}% of your complaints vs ${best.peers}% for competitors.`,
  ]
    .filter((line): line is string => Boolean(line))
    .slice(0, SHOWN_HIGHLIGHTS);
}

export function buildComparison(you: BrandMetrics, peers: BrandMetrics[]) {
  const described = [you, ...peers].map(describeBrand);
  const rows = sentimentRows(described[0], described.slice(1));
  const complaints = complaintGaps(described[0], described.slice(1));
  return {
    brands: described,
    gaps: { sentiment: rows, complaints, highlights: buildHighlights(rows, complaints) },
    hasEnoughData: peers.length > 0 && rows.some((row) => row.verdict !== "unknown"),
  };
}
