# Reliability and safety review: last30days-skill

Review date: 22 December 2026  
Reviewed project: [mvanhorn/last30days-skill](https://github.com/mvanhorn/last30days-skill)  
Reviewed version: v5.1.2 (`skills/last30days/SKILL.md` version line; GitHub release published 21 December 2026)  
Method: remote reading of the public GitHub repository (README, LICENSE, SECURITY.md, CONFIGURATION.md, SKILL.md, commit history, release notes). The skill was not installed, not run, and not vendored into this repository. It was not installed on the owner's computers.

## What the project is

last30days-skill is an agent skill and Python research engine. It searches recent public posts and listings across Reddit, X, YouTube, TikTok, Hacker News, Polymarket, GitHub, and other optional sources, then asks a host model to synthesize a brief. The README describes it as a social search engine scored by engagement, not by editors. GitHub topics include `osint`, but the documented purpose is general trend and people research, not a security product.

For NON-BIAS NEWS, that design is the wrong evidence standard. Social attention can show that a topic is being discussed. It cannot, by itself, ground a news claim.

## License

The repository is MIT licensed. Copyright (c) 2026 Matt Van Horn. MIT allows use, copy, and modification if the license notice is kept. This review does not copy the skill's code into NON-BIAS NEWS.

## Maintenance

The project is actively maintained.

- Latest release at review time: v5.1.2, published 21 December 2026.
- Default branch `main` had commits on 21 December 2026, including the 5.1.2 version bump.
- GitHub showed tens of thousands of stars and thousands of forks, about 21 open issues, and a repository size of about 63 MB.
- SECURITY.md says only the latest release receives security fixes.

Active maintenance is a reliability plus. It is not a safety guarantee. The skill changes quickly, and first-run setup can install tools from outside the repository.

## Network behavior

SECURITY.md is unusually detailed. The points that matter for this project:

- The engine says it has no telemetry, analytics, or update check of its own.
- The research topic is sent to every source that runs, and to the web-search backend. Without a paid search key, the keyless fallback uses DuckDuckGo and then Startpage.
- Default sources named in SECURITY.md include Reddit, Hacker News, Polymarket, and GitHub. Other sources turn on with a key, a CLI, or an opt-in.
- Company-like topics can be sent to Wikidata. Company runs can contact Yahoo Finance, USPTO patent search, and careers pages.
- The jobs lane, by the owner's documented decision, may read a company's job listing even where robots.txt disallows that path, unless `LAST30DAYS_JOBS_RESPECT_ROBOTS=1` is set. SECURITY.md names Google careers results as a current example.
- Optional hosted APIs include ScrapeCreators, treg, Brave, Parallel, Perplexity, OpenRouter, xAI, OpenAI, and others.
- `--publish-html` and library publish upload a report to `api.ht-ml.app` only if those flags are passed.
- If `LAST30DAYS_API_BASE` and `LAST30DAYS_API_KEY` are set, the topic is sent to that hosted endpoint instead of local sources.

A static news site that promises no tracking cannot embed this engine in the browser. Even a local run sends the query to third parties.

## Credentials, cookies, and installs

- Reddit, Hacker News, Polymarket, and GitHub can work with zero config, according to the README. Broader coverage needs keys, installed CLIs, or logged-in sessions.
- Keys may be read from the environment, config files, macOS Keychain, or `pass`.
- Browser-cookie reading is off by default and requires consent. When enabled, the engine can read X cookies (`auth_token`, `ct0`) and Truth Social `_session_id`. Firefox and Chromium readers copy the whole cookie database to a temporary file, then filter.
- A logged-in Reddit session is a separate consent path.
- First-run setup can install `yt-dlp` and Printing Press CLIs with `npx -y @mvanhorn/printing-press-library@0.1.27`. Those programs come from outside this repository. Setup can also offer ScrapeCreators and treg sign-in. Treg's installer is documented as `curl -fsSL https://treg.to/install.sh | sh`.
- If a Gemini, OpenAI, xAI, or OpenRouter key is present, the engine may send the topic plus shortlisted titles, snippets, and comments to that provider for reranking, even when the key was stored for another purpose.

These are acceptable risks only for a consenting local user who wants social search. They are not acceptable as hidden dependencies of a public static site.

## Star prompt

Qualifying interactive runs keep a local counter. On the fifth or later run across at least two local days, if `gh` is signed in, the engine may check whether the account already starred the repository and offer to star it. Starring happens only after explicit `--star-repo` consent. The topic is not sent in that check. The prompt can be disabled with `LAST30DAYS_NO_STAR_PROMPT=1` or `DO_NOT_TRACK=1`. This is a product nudge, not a news source.

## Fit for GitHub Pages

Poor fit.

- GitHub Pages serves static files. last30days is a local Python/Node research engine with optional native binaries.
- The published NON-BIAS NEWS site must not load third-party scripts, set cookies, or collect user information. Running last30days in the reader's browser is impossible; running it at page-view time would also break the privacy rule.
- The skill's output is a social-attention brief. This site's rule is that news claims need opened major articles and primary sources.

## Safety verdict

**Reliable as an actively maintained open-source research skill for a consenting local user. Not safe to embed, vendor, or run as part of this static site. Not a substitute for reading major news articles and primary documents.**

Reasons:

1. It sends research topics to many outside services.
2. Optional paths read browser cookies, install external CLIs, and send snippets to hosted models.
3. The jobs lane can ignore robots.txt unless configured otherwise.
4. Engagement ranking is not evidence.
5. The `osint` topic tag does not make the tool a vetted intelligence system; it also does not make it malware. The documented behavior is social and web research with a wide permission surface.

## How this project used it

Decision: **vendor nothing, and do not run the skill.**

- The repository was reviewed remotely.
- No last30days code, keys, cookies, or reports were committed.
- The skill was not installed on the owner's computers.
- Story selection used public news roundups dated 21–22 December 2026, then each chosen story was checked by opening major articles and primary sources.
- Social posts were not used as evidence.

A later editor could run last30days offline, at research time only, to see which topics are drawing attention. Any such run would still have to treat posts as signals, then open real articles before writing a story. That optional research use is not part of the published site.

## Related site pages

The public reader summarizes this review on the page `last30days`. The privacy page states that the published site makes no third-party research calls.
