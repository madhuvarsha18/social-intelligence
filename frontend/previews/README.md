# MGM Healthcare Intelligence previews

The populated previews use synthetic test responses for Demo Medical Centre and Example General Hospital. The sample figures illustrate the interface and represent no real hospital. The browser test intercepted API traffic locally.

| Screen | Preview |
| --- | --- |
| Sign-in | [Desktop](01-sign-in.png) |
| Executive Overview | [Before analysis](02-overview-start.png) · [Desktop with results](03-overview.png) · [Mobile with results](11-mobile-overview.png) |
| Public Sentiment | [Desktop](04-sentiment.png) |
| Patient Experience | [Desktop with a theme expanded](05-patient-experience.png) |
| Competitor Intelligence | [Desktop](06-competitors.png) |
| Trends & Insights | [Desktop](07-trends.png) |
| Media Coverage | [Desktop](08-media.png) |
| Social Discussions | [Desktop](09-discussions.png) |
| Saved Searches | [Desktop](10-saved-searches.png) |

## Modified files

- `index.html`, `src/App.tsx`, `src/Icon.tsx`, `src/SearchForm.tsx`, `src/styles.css`
- `src/analysisData.ts`, `src/format.ts`, `src/platform.ts`, `src/PostList.tsx`
- `src/dashboard/Dashboard.tsx`, `SectionNav.tsx`, `KpiTiles.tsx`, `TimelineChart.tsx`, `SourcePanels.tsx`, `SentimentCard.tsx`, `SentimentBar.tsx`, `RankedBars.tsx`
- `src/dashboard/ComplaintsSection.tsx`, `ComplaintHeatmap.tsx`, `CompetitorsSection.tsx`, `CompetitorManager.tsx`, `CompareCharts.tsx`, `GapAnalysis.tsx`, `NewsCard.tsx`, `Discussions.tsx`

## New files

- `BRANDING.md`
- `public/mgm-healthcare.webp`, `public/mgm-favicon.png`
- `src/assets/Poppins-SemiBold.ttf`, `src/assets/Poppins-OFL.txt`
- `previews/README.md` and the 11 PNG files above
