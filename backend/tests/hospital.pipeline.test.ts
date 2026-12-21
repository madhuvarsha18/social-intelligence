import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import mongoose from "mongoose";
import { BrandModel } from "../src/models/Brand";
import { CommentModel } from "../src/models/Comment";
import { NewsItemModel } from "../src/models/NewsItem";
import { SocialPostModel } from "../src/models/SocialPost";
import { reclassifyBrand } from "../src/services/reclassification.service";
import { CLASSIFIER_VERSION } from "../src/services/relevance.service";
import { resolveHospital } from "../src/services/hospital.identity";
import { comparisonCohort, DEFAULT_COMPARISON } from "../src/services/comparison.summary";

test("comparison requires recently collected common platforms and guards pending relevance", () => {
  const now = new Date("2026-12-16T10:00:00Z");
  const sample = (day: number, entries: ["reddit" | "youtube" | "instagram", boolean, boolean][]) => ({
    collectedAt: new Date(Date.UTC(2026, 11, day)), postIds: [],
    sources: entries.map(([platform, isSuccessful, relevancePending]) => ({ platform, isSuccessful, relevancePending, added: 0, updated: 0, fetched: 0 })),
  });
  const cohort = comparisonCohort([
    sample(15, [["reddit", true, false], ["youtube", true, false]]),
    sample(14, [["reddit", true, false], ["youtube", true, true]]),
    sample(2, [["reddit", true, false]]),
    sample(14, [["instagram", true, false], ["reddit", false, false]]),
  ], now, DEFAULT_COMPARISON);
  assert.deepEqual(cohort.platforms, ["reddit"]);
  assert.deepEqual(cohort.participants, [true, true, false, false]);
  assert.equal(cohort.startAt?.toISOString(), "2026-11-15T00:00:00.000Z");
  assert.equal(cohort.endAt?.toISOString(), "2026-12-14T00:00:00.000Z");
  assert.equal(comparisonCohort([sample(15, [["reddit", true, false]])], now).basis, "unavailable");
});

const fixtureUri = process.env.MGM_TEST_MONGO_URI;
test("local Mongo regression covers auth, filtered ingestion and comments, live discovery fixtures, saved analysis, rate limit and reclassification", {
  skip: !fixtureUri,
  timeout: 90_000,
}, async (t) => {
  assert(fixtureUri && /^mongodb:\/\/127\.0\.0\.1:\d+\/mgm_fixture_[a-z0-9_]+$/.test(fixtureUri));
  process.env.MONGODB_URI = fixtureUri;
  process.env.MONID_API_KEY = "fixture-monid-token";
  process.env.OPENROUTER_API_KEY = "fixture-openrouter-token";
  process.env.OPENHANDLE_API_KEY = "";
  process.env.LOG_LEVEL = "error";
  process.env.VERCEL = "1";
  process.env.DASHBOARD_PASSWORD = "fixture-workspace-password";
  const nativeFetch = globalThis.fetch;
  const providerCalls: { endpoint: string; maxCost: number; input: { body?: Record<string, unknown>; queryParams?: Record<string, unknown> } }[] = [];
  const commentUrls: string[] = [];
  const currentDate = new Date(Date.now() - 86_400_000).toISOString();
  const officialUrl = "https://newharbourhospital.in/chennai";
  const officialText = "New Harbour Hospital. Visit us in Kodambakkam Chennai. Book an appointment. Cardiology services.";
  let failDiscovery = false;
  t.mock.method(globalThis, "fetch", async (url: string | URL | Request, init?: RequestInit) => {
    const value = String(url);
    if (value.startsWith("http://127.0.0.1:")) return nativeFetch(url, init);
    if (value.startsWith("https://openrouter.ai/")) {
      const payload = JSON.parse(String(init?.body));
      const [system, user] = payload.messages.map(({ content }: { content: string }) => content);
      let answer: unknown;
      if (system.startsWith("Extract hospitals")) {
        answer = { hospitals: [{ page: 0, name: "New Harbour Hospital", location: "Kodambakkam Chennai", city: "Chennai",
          nameQuote: "New Harbour Hospital", locationQuote: "Visit us in Kodambakkam Chennai", statusQuote: "Book an appointment",
          status: "operational", aliases: [] }] };
      } else if (system.startsWith("Classify whether")) {
        answer = { results: [] };
      } else {
        answer = { results: user.split("\n").map((_line: string, id: number) => ({
          id, label: system.startsWith("You label") ? "negative" : system.includes("negative post") ? "wait_time" : "other",
        })) };
      }
      return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
    }
    assert.equal(value, "https://api.monid.ai/v1/run");
    const request = JSON.parse(String(init?.body));
    providerCalls.push(request);
    const query = String(request.input.body?.query ?? "");
    const peer = query.includes("New Harbour");
    let output;
    const topic = peer ? "New Harbour Hospital Chennai cardiac appointment" : "MGM Healthcare Chennai cardiac appointment at Aminjikarai";
    if (request.endpoint === "/free/reddit/search") {
      output = { posts: [
        { id: peer ? "peer1" : "mgm1", url: peer ? "https://reddit.com/r/Chennai/comments/peer1/thread/" : "https://redd.it/mgm1", title: topic, postedAt: currentDate, likes: 0, comments: 2 },
        { id: "noise1", url: "https://redd.it/noise1", title: "MGM Resorts casino opening", postedAt: currentDate, likes: 10000, comments: 2000 },
      ] };
    } else if (request.endpoint === "/free/youtube/search") {
      output = { videos: [
        { id: peer ? "peer2" : "mgm2", url: peer ? "https://youtu.be/peer2" : "https://youtu.be/mgm2", title: topic, postedAt: currentDate, views: 80 },
        { id: peer ? "peer2-a" : "mgm2-a", url: `https://www.youtube.com/watch?v=${peer ? "peer2" : "mgm2"}&si=tracking`, title: topic, postedAt: currentDate, views: 80 },
        { id: "noise2", url: "https://youtu.be/noise2", title: "MGM Studios movie trailers", postedAt: currentDate, views: 9000 },
      ] };
    } else if (request.endpoint.endsWith("/comments")) {
      const link = String(request.input.body?.post ?? request.input.body?.video);
      commentUrls.push(link);
      if (request.endpoint === "/free/reddit/comments") assert.equal(request.input.body.limit, 25);
      output = { comments: [
        { id: "accepted", text: `I waited an hour at ${link.includes("peer") ? "New Harbour Hospital Chennai" : "MGM Healthcare Chennai"} for my appointment`, postedAt: currentDate },
        { id: "promotion", text: "Subscribe to my channel for a crypto giveaway.", postedAt: currentDate },
      ] };
    } else if (request.endpoint === "/free/fetch") {
      output = { results: [{ url: officialUrl, final_url: officialUrl, title: "New Harbour Hospital", text: officialText }] };
    } else if (request.input.queryParams?.domain_type === "web") {
      if (failDiscovery) return new Response(null, { status: 503 });
      output = { results: [{ url: officialUrl, title: "New Harbour Hospital", snippet: "Chennai hospital appointments" }] };
    } else {
      output = { results: [
        { title: "MGM Cancer Institute launches oncology service", snippet: "MGM Cancer Institute in Chennai", url: "https://news.in/oncology?utm_medium=local", site_name: "Fixture News" },
        { title: "MGM Studios releases trailer", url: "https://news.in/movies", site_name: "Fixture News" },
      ] };
    }
    return Response.json({ runId: "fixture", status: "COMPLETED", output });
  });

  const { createApp } = await import("../src/app.js");
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise<void>((done) => server.close(() => done()));
    await mongoose.disconnect();
  });
  const address = server.address();
  assert(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  const request = (path: string, method = "GET", body?: object) => nativeFetch(base + path, {
    method, headers: { "X-Dashboard-Password": "fixture-workspace-password", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  assert.equal((await nativeFetch(base + "/brands")).status, 401);
  assert.equal((await nativeFetch(base + "/brands", { headers: { "X-Dashboard-Password": "wrong" } })).status, 401);
  assert.equal((await request("/brands")).status, 200);
  const brand = await BrandModel.create({ name: "MGM Healthcare", searchQuery: "MGM", isClient: false });
  const historical = await SocialPostModel.create({ brandId: brand._id, externalId: "old", url: "https://redd.it/old",
    platform: "reddit", title: "Fortis Malar Hospital Adyar in 2023", postedAt: new Date("2023-10-05"), likes: 10000, sentiment: "positive" });
  await CommentModel.create({ brandId: brand._id, postId: historical._id, postUrl: historical.url, platform: "reddit",
    externalId: "old-comment", text: "Old feedback", postedAt: new Date("2023-10-05"), sentiment: "positive", complaintCategory: "quality" });
  await NewsItemModel.create({ brandId: brand._id, url: "https://news.in/old-movie", title: "MGM Studios movie premiere", category: "launch" });
  let result = await request("/analyses", "POST", { name: "MGM Healthcare", location: "Chennai" });
  assert.equal(result.status, 200, await result.clone().text());
  let content = await result.json();
  assert.equal(content.brand._id, String(brand._id));
  assert.equal(content.brand.searchQuery, "MGM Healthcare Chennai");
  assert.equal(content.platforms.reduce((sum: number, row: { posts: number }) => sum + row.posts, 0), 2);
  assert.equal(content.insights.sentiment.total.positive, 0);
  assert.equal(content.insights.sentiment.total.negative, 4);
  assert.equal(content.insights.complaints.total, 4);
  assert.equal(content.insights.trends.news.items.length, 1);
  assert.equal(content.relevance.legacyPending, true);
  assert(commentUrls.every((url) => !/noise|old/.test(url)));
  assert(providerCalls.every(({ maxCost }) => maxCost === 0));
  const peer = content.insights.competitors.competitors[0];
  assert.equal(peer.name, "New Harbour Hospital");
  assert.equal(peer.status, "operational");
  assert.equal(peer.availability, "no-sample");
  const callsBeforeOpen = providerCalls.length;
  assert.equal((await request(`/analyses/${brand._id}`)).status, 200);
  assert.equal(providerCalls.length, callsBeforeOpen);
  result = await request(`/analyses/${brand._id}/competitors/${peer.id}/collect`, "POST");
  assert.equal(result.status, 200, await result.clone().text());
  content = await result.json();
  assert.equal(content.insights.competitors.competitors[0].availability, "comparable");
  assert.deepEqual(content.insights.competitors.methodology.platforms, ["reddit", "youtube"]);
  assert.equal(content.insights.competitors.hasEnoughData, false);
  const acceptedComment = await CommentModel.findOne({ brandId: brand._id, externalId: "accepted" }).lean();
  assert(acceptedComment?.relevance);
  await CommentModel.create({ brandId: brand._id, postId: historical._id, postUrl: historical.url, platform: "reddit",
    externalId: "stale-comment", text: "Stale relevant label on a historical post", postedAt: new Date("2023-10-05"),
    relevance: acceptedComment.relevance, parentFingerprint: "stale-parent", sentiment: "negative", complaintCategory: "quality" });
  const report = await reclassifyBrand(brand._id, resolveHospital(brand), { apply: false, limit: 20, retryDeferred: false });
  assert.equal(report.posts.irrelevant, 1);
  assert.equal(report.comments.irrelevant, 2);
  assert.equal((await SocialPostModel.findById(historical._id).lean())?.relevance, undefined);
  await reclassifyBrand(brand._id, resolveHospital(brand), { apply: true, limit: 20, retryDeferred: false });
  assert.equal((await SocialPostModel.findById(historical._id).lean())?.relevance?.historicalReference, "pre-mgm");
  content = await (await request(`/analyses/${brand._id}`)).json();
  assert.equal(content.relevance.legacyPending, false);
  assert.equal(content.insights.sentiment.total.positive, 0);
  failDiscovery = true;
  content = await (await request(`/analyses/${brand._id}/competitors/refresh`, "POST")).json();
  assert.equal(content.insights.competitors.discovery.stale, true);
  assert.equal(content.insights.competitors.competitors[0].id, peer.id);
  const counter = mongoose.connection.db!.collection<{ _id: string; count: number }>("api_usage");
  await counter.updateOne({ _id: `competitor:${new Date().toISOString().slice(0, 10)}` }, { $set: { count: 10 } });
  assert.equal((await request(`/analyses/${brand._id}/competitors/refresh`, "POST")).status, 429);
  assert.equal((await request(`/analyses/${brand._id}/competitors/${peer.id}`, "DELETE")).status, 200);
  assert(await SocialPostModel.exists({ brandId: brand._id, externalId: "old" }));
  const staleComment = await CommentModel.findOne({ externalId: "stale-comment" }).lean();
  assert.equal(staleComment?.relevance?.relevanceStatus, "irrelevant");
  assert.equal(staleComment?.parentFingerprint, undefined);
  assert.equal(staleComment?.sentiment, undefined);
  assert.equal(staleComment?.complaintCategory, undefined);

  const { deterministicRelevance } = await import("../src/services/relevance.service.js");
  const reviewPosts = [
    { platform: "instagram" as const, text: "MGM Healthcare explained my appointment options.", externalId: "ig-verified" },
    { platform: "twitter" as const, text: "Anyone know which MGM hospital this is?", externalId: "x-pending" },
    { platform: "twitter" as const, text: "MGM Resorts casino news", externalId: "x-rejected" },
  ];
  await SocialPostModel.insertMany(reviewPosts.map((post) => ({
    ...post, brandId: brand._id, postedAt: new Date(currentDate), url: `https://example.org/${post.externalId}`,
    relevance: deterministicRelevance(post, resolveHospital(brand)),
  })));
  const reviewPath = `/brands/${brand._id}/mentions/review?platform=twitter`;
  assert.equal((await nativeFetch(base + reviewPath)).status, 401);
  const pending = await (await request(reviewPath)).json();
  const rejected = await (await request(`${reviewPath}&status=rejected`)).json();
  assert.equal(pending.items.length, 1);
  assert.match(pending.items[0].reason, /requires context/);
  assert.equal(rejected.items.length, 1);
  assert.match(rejected.items[0].reason, /Unrelated/);
  content = await (await request(`/analyses/${brand._id}`)).json();
  assert.deepEqual(content.storedReviews.find((entry: { platform: string }) => entry.platform === "twitter"), { platform: "twitter", pending: 1, rejected: 1 });
  assert.equal(content.platforms.find((entry: { platform: string }) => entry.platform === "instagram").posts, 1);
  const months = content.insights.trends.timeline.months as { instagram: number; twitter: number }[];
  assert.equal(months.reduce((total, row) => total + row.instagram, 0), 1);
  assert(months.every((row) => row.twitter === 0));
  const mentions = await (await request(`/brands/${brand._id}/mentions`)).json();
  assert(mentions.some((post: { url: string }) => post.url.endsWith("ig-verified")));
  assert(mentions.every((post: { platform: string }) => post.platform !== "twitter"));
});

