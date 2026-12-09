# Compliance Decision Log

Engineering notes, not legal sign-off. "NEEDS DECISION" items require review before launch.

---

## Social mention collection by brand or hospital name — 2026-12-08

**Frameworks triggered:** DPDP (assumes India; confirm) | GDPR if EU people are covered

**Data touched:** public Reddit posts and YouTube video titles/descriptions, which may contain personal or health details

**Controls applied:**
- Author handles and channel names are not stored
- Links, emails, phone numbers and @/u/ mentions are redacted before saving; text capped at 2000 characters
- Post text is not written to logs
- API listens on localhost only (no authentication yet)

**Open items (NEEDS DECISION):**
- Names or health details written in plain prose are NOT detected or removed
- Retention period (nothing is deleted today)
- Lawful basis for processing public posts about hospitals
- Sending post text to the Claude API (third-party processor, possibly cross-border)
- Data is gathered through third-party scrapers (Monid); confirm platform terms are acceptable
- Authentication and access control before any deployment

---

## Comment collection and AI sentiment labelling — 2026-12-09

**Frameworks triggered:** DPDP (assumes India; confirm) | GDPR if EU people are covered

**Data touched:** public Reddit and YouTube comments (may contain personal or health details) and post text

**Controls applied:**
- Comment authors are never stored; the source's author field is dropped on read
- Text is redacted (links, emails, phones, @/u/ mentions) and capped before saving and before sending out
- Only the first 600 characters of each item go to the labelling model; text is not written to logs
- Each item is labelled once and the label is cached, so it is not sent again
- Comments come from free sources only (maxCost 0)

**Open items (NEEDS DECISION):**
- Redacted post and comment text is sent to OpenRouter and on to the model provider (third party, possibly cross-border); confirm this is acceptable
- Names and health details written in plain prose are still not detected before sending
- Sentiment labels are model output, not verified facts; do not use them to act on individual people
- Retention period for comments (nothing is deleted today)

## News search, AI complaint themes and competitor comparison — 2026-12-09

**Frameworks triggered:** DPDP (assumes India; confirm) | GDPR if EU people are covered

**Data touched:** public news headlines and snippets about organisations; the same redacted comments as above; brand names

**Controls applied:**
- News is organisation-level public information; snippets are redacted like other text and no author data is kept
- Only a brand name and search text are sent to the model to suggest competitors
- Competitor data uses the same free sources, redaction and author-free storage as the main brand
- Removing a competitor deletes its posts, comments and news

**Open items (NEEDS DECISION):**
- News search goes through a third-party search provider via Monid; confirm its terms
- Competitor suggestions come from the model's general knowledge and can be wrong; the user can edit them
- Complaint themes and sentiment are model output and shown with small-sample warnings; do not use them to judge individuals
