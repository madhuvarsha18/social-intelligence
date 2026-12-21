import assert from "node:assert/strict";
import { test } from "node:test";

test("Openhandle Instagram rows with rich caption metadata and X rows preserve identifiers", async () => {
  process.env.MONID_API_KEY ??= "fixture";
  const { toInstagramPosts } = await import("../src/services/instagram.service.js");
  const { toTwitterPosts } = await import("../src/services/twitter.service.js");
  const [instagram] = toInstagramPosts({ data: [
    { id: null },
    { id: "12345678901234567890", code: "Album", url: "", text: "MGM Healthcare staff were helpful.",
      caption: { identifier: "metadata" }, author: { handle: "verified-handle" }, metrics: { likes: 0 }, createdAt: "not reported" },
  ] });
  assert.equal(instagram.externalId, "12345678901234567890");
  assert.equal(instagram.url, "https://www.instagram.com/p/Album/");
  assert.equal(instagram.text, "MGM Healthcare staff were helpful.");
  assert.deepEqual(instagram.providerAccounts, ["verified-handle"]);
  assert.deepEqual(instagram.reportedMetrics, ["likes"]);
  assert.equal(+instagram.postedAt, 0);
  const [twitter] = toTwitterPosts({ data: [{ id: "940100000000000001", text: "MGM Healthcare", metrics: { replies: 2 } }] });
  assert.equal(twitter.platform, "twitter");
  assert.equal(twitter.url, "https://x.com/i/status/940100000000000001");
  assert.equal(twitter.comments, 2);
  assert.throws(() => toInstagramPosts({ data: [{ id: null }] }), /no readable posts/);
});

test("hospital collection cannot use a synthetic test key and reports configuration mode", async (t) => {
  const { OpenhandleClient } = await import("../src/services/openhandle.client.js");
  t.mock.method(globalThis, "fetch", () => assert.fail("Collection must not send a test key"));
  assert.equal(new OpenhandleClient("oh_test_fixture").mode, "test");
  assert.equal(new OpenhandleClient("oh_live_fixture").mode, "live");
  assert.equal(new OpenhandleClient(undefined).mode, "unconfigured");
  await assert.rejects(new OpenhandleClient("oh_test_fixture").get("/twitter/search/posts", { q: "MGM Healthcare" }), /live credentials/);
});
