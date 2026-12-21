# Openhandle verification for MGM Healthcare Chennai

The configured backend credential is an Openhandle test key. Four requests to the provider on 16 December 2026 returned HTTP 200 and synthetic fixtures. Genuine MGM coverage and live account quota remain unverified. Each response provided a next-page cursor. The application uses one page and caps normalization at ten posts per query. No continuation or retry requests were made. [Openhandle test environment](https://openhandle.dev/docs/test-environment) · [Pagination](https://openhandle.dev/docs/concepts/pagination)

| Platform | Query | Raw rows | Distinct results for that platform |
| --- | --- | ---: | ---: |
| Instagram | `#mgmhealthcareindia` (application query) | 2 | 2 |
| Instagram | `#mgmhealthcare` (coverage probe) | 2 | 0 additional |
| X | `MGM Healthcare Chennai` (application query) | 2 | 2 |
| X | `"MGM Healthcare"` (coverage probe) | 2 | 0 additional |

All four requests used `24h` freshness, `recent` sort for Instagram and `latest` for X. Both Instagram queries returned Northstar test IDs `910100000001` and `910100000002`. Both X queries returned Copperfield test IDs `940100000000000001` and `940100000000000002`. Those duplicate pairs do not describe query coverage for a live key. The requests returned no quota or authentication errors, and the rate-limit remaining header was absent.

| Application query replay | Normalized | Duplicates | Rejected | Held | Saved in local MongoDB | Public API | Displayed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Instagram | 2 | 0 | 2 | 0 | 2 | 0 | 0 |
| X | 2 | 0 | 1 | 1 | 2 | 0 | 0 |

The local end-to-end regression used separate, controlled fixtures. One Instagram post and one X post naming MGM Healthcare without a campus passed relevance, were saved, and appeared under their own discussions filters. An Instagram URL duplicate counted once. An ambiguous X record was saved for review and excluded from both API results and the dashboard. The browser also confirmed `twitter` maps to the X filter. Rich Instagram caption metadata was reproduced in a test because the remote test response returned a null caption field. [Instagram response contract](https://openhandle.dev/docs/platforms/instagram) · [X search contract](https://openhandle.dev/docs/api-reference/twitter-search-posts-list)

For an authorised review, connect to the intended database and query the redacted stored records by saved brand ID. This read is independent of the customer-facing endpoints.

```js
db.socialposts.find({
  brandId: ObjectId("<saved-brand-id>"),
  platform: { $in: ["instagram", "twitter"] },
  "relevance.relevanceStatus": "uncertain"
}, { platform: 1, postedAt: 1, url: 1, text: 1, "relevance.reason": 1 }).limit(25)
```

To verify actual coverage, configure a live Openhandle key privately in the local backend and repeat the same query budget using a disposable database. No production configuration or data was changed.

## Dashboard follow-up

The source collection panel shows the configured Openhandle mode, the last run’s fetched and relevance counts, and the total verified posts used in analytics. Older runs can show a dash for counts they did not record. Open **Review Instagram and X mentions** to inspect stored pending and rejected posts, including their reasons and source links. The review endpoint uses the existing dashboard authentication for deployed requests. It reads saved records and leaves their classification unchanged.

The dashboard builds its platform summary, monthly timeline, and discussion samples from one read of the verified corpus. The public mentions endpoint uses the same relevance filter. The timeline groups dated posts by month and reports older or undated counts separately. The discussion list remains a sample of the verified corpus. A test key is identified in the panel and sends no Instagram or X collection requests.
