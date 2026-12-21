# MGM Healthcare Intelligence design tokens

The interface is an independent commercial pitch prototype. The official homepage supplies the full-colour mark used in the workspace and sign-in screen. The app ships the original 174 × 102 masthead WebP and the published PNG favicon locally. The mark keeps its original colours and aspect ratio. The public asset source establishes provenance. MGM’s approval and reuse terms remain unverified. [Official homepage](https://mgmhealthcare.in/) · [Masthead logo](https://mgmhealthcare.in/wp-content/uploads/2026/12/mgm-Healthcare-logo-2-174x102.webp) · [Favicon](https://mgmhealthcare.in/wp-content/uploads/2022/06/favicon.png)

| Token | Value | Source and application |
| --- | --- | --- |
| `--brand-blue` | `#23376e` | Verified site heading and small-button text. Used for headings, primary actions and active navigation. |
| `--brand-gold` | `#ffc35a` | Verified site button fill and decorative rule. Used for the overview accent. |
| `--brand-sun` | `#fecf52` | Verified site display-heading accent. Recorded for reference. |
| `--font-heading` | Poppins SemiBold | The homepage loads Poppins. This local, openly licensed font is the proposed heading face for the application. |
| `--font-body` | Segoe UI, system UI | Proposed interface face for controls, body text, tables and tabular figures. |
| `--brand-soft`, `--brand-border`, `--brand-hover` | `#edf2fc`, `#c8d4eb`, `#192b58` | Proposed derivatives for interactive states. |
| `--page`, `--panel`, `--inset`, `--elevated`, `--border` | `#f3f5f9`, `#ffffff`, `#f7f9fc`, `#e7ecf4`, `#dce3ed` | Proposed neutral surfaces and dividers. White also appears as the official site body background. |
| `--text`, `--muted`, `--focus` | `#1b2941`, `#53627a`, `#2868b6` | Proposed content, secondary text and focus colours. |
| `--positive`, `--neutral`, `--negative` | `#16734e`, `#596d8f`, `#aa354a` | Proposed sentiment colours. Labels and counts identify categories throughout. |

The official layout sets the body and many headings in Gotham and uses Gotham Rounded for display headings and small buttons. It also declares `#23386f` in some page-specific headings. The site’s default buttons are gold with dark text and a large pill radius. The dashboard adapts this palette to compact blue actions with a 7px radius. Its typography uses the proposed pairing above and loads the Poppins asset locally under the SIL Open Font License. [Official layout CSS](https://mgmhealthcare.in/wp-content/themes/mgm/assets/styles/layout.css?ver=1.0.0) · [Official font declarations](https://mgmhealthcare.in/wp-content/themes/mgm/assets/fonts/fonts.css?ver=1.0.0) · [Poppins source and licence](https://github.com/google/fonts/tree/main/ofl/poppins)

The CSS variables in [styles.css](src/styles.css) define surfaces, text, focus, metric and chart colours, spacing, radii and shadows. Platform and comparison colours are proposed chart colours. Inline feedback excerpts mask common email, phone and explicit patient ID patterns. Free text and linked public sources can still contain identifying details.
