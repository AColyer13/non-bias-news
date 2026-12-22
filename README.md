# NON-BIAS NEWS

A zero-dependency static reader of major news stories. Each story is read from several outlets and, where possible, from a primary source. The page says where bias comes from, flags claims that lack evidence, and offers a plain rewrite.

Intended live URL: [https://acolyer13.github.io/non-bias-news/](https://acolyer13.github.io/non-bias-news/)

## Local build

The compiler uses only Node.js built-in modules. No npm install is required.

```bash
node scripts/build.js
node scripts/check-links.js
```

That writes `_site/`. Serve the folder with any static file server:

```bash
python3 -m http.server 8080 --directory _site
```

Hash routes such as `#/story/un-caretaker` work under a GitHub Pages project path.

## Publishing

Pull requests build and check links only. Deploy jobs run after merge to `main`. A missing Pages site cannot fail the pull-request check. Do not enable GitHub Pages from a pull request.

## Review of last30days-skill

See [docs/last30days-review.md](docs/last30days-review.md). The skill was reviewed and not vendored.

## Trust

- No analytics, cookies, or third-party scripts.
- Built by Adam Colyer.
- Report mistakes at [GitHub issues](https://github.com/AColyer13/non-bias-news/issues).
