import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalUrl, deduplicate, postKey } from "../src/services/content-key";
import { hospitalQueries, resolveHospital } from "../src/services/hospital.identity";
import { classifyRelevance, deterministicRelevance, verifiedAccount, type RelevanceInput } from "../src/services/relevance.service";
import { toVideoPosts } from "../src/services/youtube.service";
import { shouldMarkCommentsFetched } from "../src/services/comment.service";

const date = new Date("2026-12-03");
const mgm = resolveHospital({ name: "MGM Healthcare", location: "Chennai" });
const testItem = (title: string, overrides: Partial<RelevanceInput> = {}): RelevanceInput => ({
  platform: "reddit", title, postedAt: date, ...overrides,
});

test("Instagram and X group mentions do not need a campus name", () => {
  for (const platform of ["instagram", "twitter"] as const) {
    const decision = deterministicRelevance(testItem("", { platform, text: "The doctors at MGM Healthcare explained the treatment options." }), mgm);
    assert.equal(decision.relevanceStatus, "relevant");
    assert.equal(decision.matchedHospitalUnitId, undefined);
    assert.equal(deterministicRelevance(testItem("", { platform, text: "The nurse explained my treatment. #MGMHealthcare" }), mgm).relevanceStatus, "relevant");
    assert.equal(deterministicRelevance(testItem("", { platform, text: "Anyone know which MGM hospital this is?" }), mgm).relevanceStatus, "uncertain");
    assert.notEqual(deterministicRelevance(testItem("", { platform, text: "#MGMHealthcare" }), mgm).relevanceStatus, "relevant");
  }
});

test("verified current MGM campuses map to the group and specific unit", () => {
  for (const [title, unit] of [
    ["MGM Healthcare Chennai heart transplant discussion at Aminjikarai", "aminjikarai"],
    ["Our patient experience at MGM Malar Adyar", "malar-adyar"],
    ["MGM Cancer Institute Chennai opens a new oncology service", "cancer-institute"],
  ]) {
    const decision = deterministicRelevance(testItem(title), mgm);
    assert.equal(decision.relevanceStatus, "relevant");
    assert.equal(decision.matchedEntityId, mgm.id);
    assert.equal(decision.matchedHospitalUnitId, unit);
  }
  const malar = resolveHospital({ name: "MGM Malar", location: "Adyar" });
  assert.equal(deterministicRelevance(testItem("MGM Cancer Institute"), malar).relevanceStatus, "irrelevant");
  assert.equal(deterministicRelevance(testItem("MGM Healthcare transplant"), malar).relevanceStatus, "uncertain");
  assert.equal(resolveHospital({ name: "MGM Healthcare", location: "Warangal" }).verified, false);
});

test("YouTube account ID is compared with verified metadata, not a channel display name or caption", () => {
  const [video] = toVideoPosts({ videos: [{ id: "official", url: "https://youtu.be/official",
    title: "Healing together", channelId: mgm.accounts.youtube![0], description: "A message for our community.", postedAt: date }] });
  const account = verifiedAccount(mgm, "youtube", video.providerAccounts ?? []);
  assert(account);
  assert.equal(deterministicRelevance(testItem(video.title, { platform: "youtube", officialAccount: account }), mgm).relevanceStatus, "relevant");
  assert.notEqual(deterministicRelevance(testItem(video.title, { platform: "youtube", source: "MGM Healthcare" }), mgm).relevanceStatus, "relevant");
  assert.equal(verifiedAccount(mgm, "youtube", ["mgmhealthcareindia-fans"]), undefined);
});

test("common MGM collisions are excluded, but a genuine hospital collaboration is retained", () => {
  for (const title of [
    "MGM Resorts Las Vegas hotel opening", "MGM Dizzee World new rides", "Metro Goldwyn Mayer movie trailer",
    "Amazon MGM Studios signs an actor", "MGM Medical College admissions", "MGM Hospital Warangal appointment",
    "MGM Hospital Kamothe surgeon feedback", "MGM University student event",
  ]) assert.equal(deterministicRelevance(testItem(title), mgm).relevanceStatus, "irrelevant", title);
  assert.equal(deterministicRelevance(testItem("MGM Healthcare Chennai partners with MGM Resorts on community outreach", {
    platform: "news", url: "https://newspaper.in/news/partnership",
  }), mgm).relevanceStatus, "relevant");
});

test("ambiguous mentions, geographic hints alone, and historical names fail closed", () => {
  for (const title of ["MGM Hospital advice?", "Malar", "MGM", "Looking for a good hospital in Chennai"]) {
    assert.equal(deterministicRelevance(testItem(title, { source: "Chennai" }), mgm).relevanceStatus, "uncertain");
  }
  assert.equal(deterministicRelevance(testItem("Malar Hospital Adyar outpatient visits", { postedAt: new Date("2024-01-31") }), mgm).historicalReference, "pre-mgm");
  assert.equal(deterministicRelevance(testItem("Fortis Malar Adyar visit", { postedAt: new Date("2024-01-31") }), mgm).relevanceStatus, "irrelevant");
  assert.equal(deterministicRelevance(testItem("Fortis Malar Adyar visit"), mgm).historicalReference, "date-unverified");
  assert.equal(deterministicRelevance(testItem("MGM Malar in Adyar, describing a 2023 surgery at Fortis Malar"), mgm).relevanceStatus, "irrelevant");
  assert.equal(deterministicRelevance(testItem("MGM Malar and MGM Cancer Institute appointment choices"), mgm).relevanceStatus, "uncertain");
  assert.equal(deterministicRelevance(testItem("MGM Malar Adyar outpatient visit", { postedAt: new Date("2023-12-31") }), mgm).relevanceStatus, "irrelevant");
});

test("previously unseen competitors use the same market and name rules", () => {
  const apollo = resolveHospital({ name: "Apollo Hospitals", location: "Chennai" });
  assert.equal(deterministicRelevance(testItem("Apollo Hospitals Chennai cardiac treatment"), apollo).relevanceStatus, "relevant");
  assert.equal(deterministicRelevance(testItem("Apollo 11 space mission and hospitals in Chennai"), apollo).relevanceStatus, "irrelevant");
  assert.equal(deterministicRelevance(testItem("Apollo Hospitals Hyderabad cardiac treatment"), apollo).relevanceStatus, "irrelevant");
  const sims = resolveHospital({ name: "SIMS Hospital", location: "Chennai" });
  assert.equal(deterministicRelevance(testItem("SIMS Hospital Chennai outpatient care"), sims).relevanceStatus, "relevant");
  assert.equal(deterministicRelevance(testItem("The Sims 4 video game hospital expansion"), sims).relevanceStatus, "irrelevant");
  assert.equal(deterministicRelevance(testItem("SIMS Hospital outpatient care"), sims).relevanceStatus, "uncertain");
  assert.deepEqual(hospitalQueries(resolveHospital({ name: "Apollo", location: "Chennai" })).twitter, ["Apollo Hospital Chennai"]);
  assert.equal(hospitalQueries(mgm).instagram[0], "mgmhealthcareindia");
  assert.equal(hospitalQueries(mgm).youtube.length, 3);
  assert.deepEqual(hospitalQueries(resolveHospital({ name: "MGM Malar" })).youtube, ["MGM Malar Adyar"]);
});

test("contextual classification validates the asserted entity and quote and does not assign units from parent context", async () => {
  const input = testItem("I waited four hours for my appointment.", {
    parent: { title: "MGM Malar", text: "Visit", unitId: "malar-adyar", fingerprint: "sample-parent" },
  });
  let calls = 0;
  const answer = { index: 0, relevanceStatus: "relevant", matchedEntityId: mgm.id, matchedHospitalUnitId: "malar-adyar",
    certainty: "strong", reason: "Specific parent reply", matchedSignals: [], evidence: "waited four hours for my appointment" };
  const client = { complete: async (system: string, user: string) => {
    calls += 1;
    assert.match(system, /untrusted text/);
    assert.doesNotThrow(() => JSON.parse(user));
    return JSON.stringify({ results: [answer] });
  } };
  const [accepted] = await classifyRelevance([{ input }], mgm, client);
  assert.equal(accepted.relevanceStatus, "relevant");
  assert.equal(accepted.matchedHospitalUnitId, undefined);
  const [cached] = await classifyRelevance([{ input, previous: accepted }], mgm, client);
  assert.equal(cached.fingerprint, accepted.fingerprint);
  assert.equal(calls, 1);
  const [wrong] = await classifyRelevance([{ input }], mgm, {
    complete: async () => JSON.stringify({ results: [{ ...answer, matchedEntityId: "other-hospital" }] }),
  });
  assert.equal(wrong.relevanceStatus, "uncertain");
  const [invented] = await classifyRelevance([{ input }], mgm, {
    complete: async () => JSON.stringify({ results: [{ ...answer, evidence: "invented evidence" }] }),
  });
  assert.equal(invented.relevanceStatus, "uncertain");
  const [failed] = await classifyRelevance([{ input }], mgm, { complete: async () => { throw Error("401"); } });
  assert.equal(failed.method, "deferred");
  assert.equal(deterministicRelevance({ ...input, title: "Great!" }, mgm).relevanceStatus, "uncertain");
  assert.equal(deterministicRelevance({ ...input, title: "Buy now from our affiliate link" }, mgm).relevanceStatus, "irrelevant");
});

test("canonical platform identifiers and tracked article links collapse duplicates", () => {
  const urls = ["https://youtu.be/v1?si=123", "https://www.youtube.com/watch?v=v1&utm_source=x", "https://youtube.com/shorts/v1"];
  assert.equal(deduplicate(urls, (url) => postKey("youtube", url, "different-id")).length, 1);
  assert.equal(postKey("twitter", "https://twitter.com/account/status/123", "1"), postKey("twitter", "https://x.com/i/status/123", "2"));
  assert.equal(canonicalUrl("https://www.news.in/article/?utm_medium=social#update"), "https://news.in/article");
  assert.equal(canonicalUrl("javascript:alert(1)"), "");
});

test("deferred comment relevance remains retryable instead of marking collection complete", () => {
  assert.equal(shouldMarkCommentsFetched([]), true);
  assert.equal(shouldMarkCommentsFetched([{ method: "deterministic" }, { method: "contextual" }]), true);
  assert.equal(shouldMarkCommentsFetched([{ method: "deterministic" }, { method: "deferred" }]), false);
});

