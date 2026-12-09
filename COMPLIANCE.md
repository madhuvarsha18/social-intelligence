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
