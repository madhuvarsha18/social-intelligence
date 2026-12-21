import assert from "node:assert/strict";
import { test } from "node:test";
import { discoverHospitals, discoveryProviders, validateHospital, type DiscoveryProviders } from "../src/services/hospital.discovery";
import { resolveHospital } from "../src/services/hospital.identity";
import { MonidClient } from "../src/services/monid.client";

const subject = resolveHospital({ name: "MGM Healthcare" });
const source = "https://newharbourhospital.in/chennai";
const fetched = {
  url: source, title: "New Harbour Hospital",
  text: "New Harbour Hospital. Visit us in Kodambakkam Chennai. Book an appointment. Cardiology and cancer care. https://www.instagram.com/newharbourhospital/",
  fetched: true,
};
const answer = {
  page: 0, name: "New Harbour Hospital", city: "Chennai", location: "Kodambakkam Chennai",
  nameQuote: "New Harbour Hospital", locationQuote: "Visit us in Kodambakkam Chennai", statusQuote: "Book an appointment",
  status: "operational", aliases: ["New Harbour Airport"],
};

test("a previously unknown hospital is qualified by its live official evidence and specialty overlap", async () => {
  const searches: string[] = [];
  const provider: DiscoveryProviders = {
    search: async (query) => { searches.push(query); return [fetched]; },
    fetchPages: async (urls) => { assert.deepEqual(urls, [source]); return [fetched]; },
    llm: { complete: async () => JSON.stringify({ hospitals: [answer, answer] }) },
  };
  const [entry, duplicate] = await discoverHospitals(provider, subject);
  assert.equal(duplicate, undefined);
  assert.equal(entry.identity.name, "New Harbour Hospital");
  assert.deepEqual(entry.overlap, ["Cardiac care", "Oncology"]);
  assert.deepEqual(entry.identity.aliases, []);
  assert.deepEqual(entry.identity.accounts.instagram, ["newharbourhospital"]);
  assert.equal(entry.identity.market, "Chennai");
  assert(searches.every((query) => query.startsWith("Chennai ")));
});

test("hallucinated, non-official, out-of-market and irrelevant candidates cannot qualify", () => {
  assert.equal(validateHospital({ ...answer, name: "Invented Hospital" }, [fetched], subject), undefined);
  assert.equal(validateHospital(answer, [{ ...fetched, url: "https://justdial.com/newharbourhospital" }], subject), undefined);
  assert.equal(validateHospital(answer, [{ ...fetched, fetched: false }], subject), undefined);
  assert.equal(validateHospital(answer, [{ ...fetched, text: fetched.text.replace("Cardiology and cancer care.", "Eye care.") }], subject), undefined);
  assert.equal(validateHospital({ ...answer, city: "Mumbai" }, [fetched], subject), undefined);
  const closure = { ...fetched, text: "New Harbour Hospital. Visit us in Kodambakkam Chennai. The hospital is permanently closed. Cardiology." };
  assert.equal(validateHospital(answer, [closure], subject), undefined);
  assert.equal(validateHospital({ ...answer, status: "closed", statusQuote: "The hospital is permanently closed" }, [closure], subject)?.status, "closed");
});

test("provider failure never asks the LLM to invent peers", async () => {
  const provider: DiscoveryProviders = {
    search: async () => { throw Error("network off"); },
    fetchPages: async () => { assert.fail("No pages to fetch"); },
    llm: { complete: async () => { assert.fail("No model call without evidence"); } },
  };
  await assert.rejects(discoverHospitals(provider, subject), /network off/);
});

test("discovery uses the documented zero-cost Monid web search and public-page fetch", async () => {
  const requests: { endpoint: string; maxCost: number; input: unknown }[] = [];
  const client = new MonidClient({ apiKey: "fixture", fetchImpl: async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    requests.push(body);
    const output = body.endpoint === "/free/search" ? { results: [{ title: fetched.title, url: source, snippet: "Chennai" }] }
      : { results: [{ url: source, final_url: source, title: fetched.title, text: fetched.text }] };
    return Response.json({ runId: "fixture", status: "COMPLETED", output });
  } });
  const provider = discoveryProviders(client, { complete: async () => JSON.stringify({ hospitals: [answer] }) });
  assert.equal((await discoverHospitals(provider, subject))[0].identity.name, answer.name);
  assert.equal(requests.length, 3);
  assert(requests.every(({ maxCost }) => maxCost === 0));
  assert.deepEqual(requests[2].input, { body: { urls: [source], ttl: 0 } });
});

