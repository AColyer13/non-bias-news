#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const WIKI = path.join(ROOT, "research", "wiki");
const SITE_SRC = path.join(ROOT, "site");
const OUT = path.join(ROOT, "_site");

const ALLOWLIST = new Set([
  ".nojekyll",
  "index.html",
  "styles.css",
  "app.js",
  "data.js",
  "favicon.svg",
]);

const FORBIDDEN_NAMES = [
  "findings.tsv",
  "findings-log.md",
  "log.md",
  "program.md",
  "prepare.py",
  "train.py",
  "results.tsv",
  "AGENTS.md",
  "CLAUDE.md",
  "research-brief.md",
];

const REQUIRED_STORY_FIELDS = ["Region", "Places", "As of"];
const REQUIRED_SOURCE_FIELDS = ["Outlet", "Date", "URL"];
const REQUIRED_PAGES = [
  "start-here",
  "method",
  "about",
  "privacy",
  "last30days",
  "index",
];

function fail(message) {
  console.error("BUILD ERROR: " + message);
  process.exitCode = 1;
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function rmDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function listMarkdown(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => path.join(dir, name));
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function titleCase(word) {
  if (!word) return "";
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function displayNameFromSlug(slug) {
  return slug
    .split("-")
    .map((part) => titleCase(part))
    .join(" ");
}

function parseMeta(lines) {
  const meta = {};
  let i = 0;
  if (lines[0] && lines[0].startsWith("# ")) i = 1;
  while (i < lines.length && lines[i].trim() === "") i += 1;
  while (i < lines.length) {
    const line = lines[i];
    const match = line.match(/^- ([^:]+):\s*(.*)$/);
    if (!match) break;
    meta[match[1].trim()] = match[2].trim();
    i += 1;
  }
  return { meta, bodyStart: i };
}

function extractWikiLinks(text) {
  const links = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let match;
  while ((match = re.exec(text))) links.push(match[1].trim());
  return links;
}

function stripMarkdown(text) {
  return String(text)
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^>\s?/gm, "")
    .replace(/^#+\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inlineMarkdown(text, ctx) {
  const codes = [];
  let out = String(text).replace(/`([^`]+)`/g, (_, code) => {
    const token = "%%CODE" + codes.length + "%%";
    codes.push("<code>" + escapeHtml(code) + "</code>");
    return token;
  });

  out = escapeHtml(out);

  out = out.replace(/\[\[([^\]]+)\]\]/g, (_, slug) => {
    const clean = slug.trim();
    ctx.links.add(clean);
    const href = ctx.hrefFor(clean);
    const label = ctx.labelFor(clean);
    return '<a href="' + href + '">' + escapeHtml(label) + "</a>";
  });

  out = out.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, (_, label, url) => {
    return (
      '<a href="' +
      escapeHtml(url) +
      '" rel="noopener noreferrer" target="_blank">' +
      label +
      "</a>"
    );
  });

  out = out.replace(/(^|[\s(])((https?:\/\/)[^\s<]+)/g, (_, pre, url) => {
    const clean = url.replace(/[),.;]+$/, "");
    const trail = url.slice(clean.length);
    return (
      pre +
      '<a href="' +
      clean +
      '" rel="noopener noreferrer" target="_blank">' +
      clean +
      "</a>" +
      trail
    );
  });

  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");

  codes.forEach((html, i) => {
    out = out.replace("%%CODE" + i + "%%", html);
  });
  return out;
}

function isTableDivider(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function splitTableRow(line) {
  let row = line.trim();
  if (row.startsWith("|")) row = row.slice(1);
  if (row.endsWith("|")) row = row.slice(0, -1);
  return row.split("|").map((cell) => cell.trim());
}

function mdToHtml(markdown, ctx) {
  const lines = String(markdown).replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let i = 0;

  function flushParagraph(buf) {
    if (!buf.length) return;
    html.push("<p>" + inlineMarkdown(buf.join(" "), ctx) + "</p>");
    buf.length = 0;
  }

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      html.push(
        "<h" +
          level +
          ">" +
          inlineMarkdown(heading[2], ctx) +
          "</h" +
          level +
          ">"
      );
      i += 1;
      continue;
    }

    if (line.trim().startsWith("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      html.push('<div class="table-wrap"><table><thead><tr>');
      headers.forEach((cell) => {
        html.push("<th>" + inlineMarkdown(cell, ctx) + "</th>");
      });
      html.push("</tr></thead><tbody>");
      rows.forEach((row) => {
        html.push("<tr>");
        row.forEach((cell) => {
          html.push("<td>" + inlineMarkdown(cell, ctx) + "</td>");
        });
        html.push("</tr>");
      });
      html.push("</tbody></table></div>");
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      html.push("<ul>");
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        html.push(
          "<li>" + inlineMarkdown(lines[i].replace(/^\s*[-*]\s+/, ""), ctx) + "</li>"
        );
        i += 1;
      }
      html.push("</ul>");
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      html.push(
        "<blockquote><p>" + inlineMarkdown(quote.join(" "), ctx) + "</p></blockquote>"
      );
      continue;
    }

    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !(lines[i].trim().startsWith("|") && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    flushParagraph(para);
  }

  return html.join("\n");
}

function unique(values) {
  const seen = new Set();
  const out = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

function badgeLabel(status) {
  const text = String(status || "");
  if (/unverified|incomplete/i.test(text)) return "Partly unverified";
  if (/primary/i.test(text)) return "Primary source";
  if (/method|judgment/i.test(text)) return "Method";
  if (/trust|privacy|about/i.test(text)) return "Trust page";
  if (/grounded|opened/i.test(text)) return "Opened sources";
  return "Reader entry";
}

function statusTone(status) {
  const text = String(status || "");
  if (/unverified|incomplete/i.test(text)) return "contested";
  if (/primary|grounded|opened/i.test(text)) return "keep";
  if (/method|judgment/i.test(text)) return "legacy";
  return "plain";
}

function firstProse(body) {
  const chunks = body
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  for (const chunk of chunks) {
    if (chunk.startsWith("#")) continue;
    if (chunk.startsWith("- ")) continue;
    if (chunk.startsWith(">")) continue;
    const plain = stripMarkdown(chunk);
    if (plain.length <= 40) continue;
    return plain.length > 280 ? plain.slice(0, 277).replace(/\s+\S*$/, "") + "…" : plain;
  }
  const chosen = stripMarkdown(body);
  return chosen.length > 280 ? chosen.slice(0, 277).replace(/\s+\S*$/, "") + "…" : chosen;
}

function walkFiles(dir, acc) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function build() {
  const errors = [];
  const pages = {};

  const sources = [
    { dir: path.join(WIKI, "stories"), folder: "stories" },
    { dir: path.join(WIKI, "sources"), folder: "sources" },
    { dir: path.join(WIKI, "syntheses"), folder: "syntheses" },
  ];

  const indexPath = path.join(WIKI, "index.md");
  if (fs.existsSync(indexPath)) {
    sources.push({ dir: null, folder: "index", file: indexPath, slug: "index" });
  }

  const files = [];
  for (const source of sources) {
    if (source.file) {
      files.push(source);
    } else {
      for (const file of listMarkdown(source.dir)) {
        files.push({
          file,
          folder: source.folder,
          slug: path.basename(file, ".md"),
        });
      }
    }
  }

  if (!files.length) {
    errors.push("No wiki markdown files were found.");
  }

  const slugSet = new Set(files.map((item) => item.slug));

  function hrefFor(slug) {
    if (pages[slug] && pages[slug].isStory) return "#/story/" + slug;
    return "#/page/" + slug;
  }

  function labelFor(slug) {
    if (pages[slug]) return pages[slug].name;
    if (slugSet.has(slug)) return displayNameFromSlug(slug);
    return slug;
  }

  for (const item of files) {
    const raw = read(item.file);
    const lines = raw.replace(/\r\n/g, "\n").split("\n");
    const title = (lines[0] || "").replace(/^#\s+/, "").trim();
    const parsed = parseMeta(lines);
    const body = lines.slice(parsed.bodyStart).join("\n").trim();
    const kind = parsed.meta.Kind || (item.folder === "index" ? "index" : item.folder.replace(/s$/, ""));
    const isStory = item.folder === "stories";
    const name = parsed.meta["Display name"] || title || displayNameFromSlug(item.slug);

    pages[item.slug] = {
      slug: item.slug,
      folder: item.folder,
      kind,
      title,
      name,
      isStory,
      evidenceStatus: parsed.meta["Evidence status"] || "",
      badgeLabel: badgeLabel(parsed.meta["Evidence status"] || ""),
      statusTone: statusTone(parsed.meta["Evidence status"] || ""),
      rawMeta: parsed.meta,
      body,
      wikiLinks: extractWikiLinks(raw),
      summary: firstProse(body),
    };
  }

  const ctx = {
    links: new Set(),
    hrefFor,
    labelFor,
  };

  for (const slug of Object.keys(pages)) {
    const page = pages[slug];
    page.html = mdToHtml(page.body, ctx);
    page.summaryHtml = inlineMarkdown(page.summary, ctx);
    page.searchText = stripMarkdown(
      [
        page.name,
        page.title,
        page.summary,
        page.body,
        page.evidenceStatus,
        page.rawMeta.Region,
        page.rawMeta.Places,
        page.rawMeta.Outlet,
        page.rawMeta.Date,
      ].join(" ")
    ).toLowerCase();
  }

  const stories = [];
  for (const slug of Object.keys(pages).sort()) {
    const page = pages[slug];
    if (page.folder !== "stories") continue;
    const meta = page.rawMeta;
    const record = {
      slug,
      name: page.name,
      title: page.title,
      summary: page.summary,
      evidenceStatus: page.evidenceStatus,
      badgeLabel: page.badgeLabel,
      statusTone: page.statusTone,
      region: meta.Region || "",
      places: meta.Places || "",
      asOf: meta["As of"] || "",
      relatedSources: unique(page.wikiLinks.filter((link) => pages[link] && pages[link].folder === "sources")),
    };
    page.profile = record;
    stories.push(record);
  }

  const sourcePages = Object.values(pages)
    .filter((page) => page.folder === "sources")
    .map((page) => ({
      slug: page.slug,
      name: page.title,
      summary: page.summary,
      evidenceStatus: page.evidenceStatus,
      statusTone: page.statusTone,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const syntheses = Object.values(pages)
    .filter((page) => page.folder === "syntheses")
    .map((page) => ({
      slug: page.slug,
      name: page.title,
      summary: page.summary,
      evidenceStatus: page.evidenceStatus,
      statusTone: page.statusTone,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const publicPages = {};
  for (const slug of Object.keys(pages)) {
    const page = pages[slug];
    publicPages[slug] = {
      slug: page.slug,
      folder: page.folder,
      kind: page.kind,
      title: page.title,
      name: page.name,
      isStory: page.isStory,
      evidenceStatus: page.evidenceStatus,
      badgeLabel: page.badgeLabel,
      statusTone: page.statusTone,
      summary: page.summary,
      summaryHtml: page.summaryHtml,
      html: page.html,
      wikiLinks: page.wikiLinks,
      searchText: page.searchText,
      profile: page.profile || null,
    };
  }

  const regions = [];
  const seenRegions = new Set();
  for (const story of stories) {
    if (story.region && !seenRegions.has(story.region)) {
      seenRegions.add(story.region);
      regions.push(story.region);
    }
  }
  regions.sort((a, b) => a.localeCompare(b));

  const data = {
    site: {
      title: "NON-BIAS NEWS",
      subtitle: "Evidence first",
      liveUrl: "https://acolyer13.github.io/non-bias-news/",
    },
    stats: {
      stories: stories.length,
      sources: sourcePages.length,
      syntheses: syntheses.length,
      pages: Object.keys(publicPages).length,
      regions: regions.length,
    },
    stories,
    regions,
    syntheses,
    sources: sourcePages,
    pages: publicPages,
  };

  if (!stories.length) errors.push("Parsed story entries are empty.");
  if (stories.length < 6) errors.push("Expected at least 6 stories, found " + stories.length + ".");
  if (!sourcePages.length) errors.push("Parsed source entries are empty.");
  if (!syntheses.length) errors.push("Parsed synthesis entries are empty.");
  for (const slug of REQUIRED_PAGES) {
    if (!pages[slug]) errors.push("Required page is missing: " + slug);
  }

  for (const slug of Object.keys(pages)) {
    const page = pages[slug];
    if (!page.title) errors.push("Entry " + slug + " has an empty title.");
    if (!page.html || !stripMarkdown(page.body)) {
      errors.push("Entry " + slug + " parsed to an empty body.");
    }
    if (page.isStory) {
      for (const field of REQUIRED_STORY_FIELDS) {
        if (!page.rawMeta[field]) {
          errors.push("Story " + slug + " is missing required field: " + field);
        }
      }
      if (!/## What happened/.test(page.body)) {
        errors.push("Story " + slug + " is missing a What happened section.");
      }
      if (!/## Where bias comes from/.test(page.body)) {
        errors.push("Story " + slug + " is missing a Where bias comes from section.");
      }
      if (!/## Plain rewrite/.test(page.body)) {
        errors.push("Story " + slug + " is missing a Plain rewrite section.");
      }
    }
    if (page.folder === "sources") {
      for (const field of REQUIRED_SOURCE_FIELDS) {
        if (!page.rawMeta[field]) {
          errors.push("Source " + slug + " is missing required field: " + field);
        }
      }
      if (page.rawMeta.URL && !/^https?:\/\//.test(page.rawMeta.URL)) {
        errors.push("Source " + slug + " has a non-http URL.");
      }
    }
  }

  const unresolved = [];
  for (const slug of Object.keys(pages)) {
    for (const link of pages[slug].wikiLinks) {
      if (!slugSet.has(link)) {
        unresolved.push(slug + " -> [[" + link + "]]");
      }
    }
  }
  if (unresolved.length) {
    errors.push("Unresolved wiki links:\n  " + unresolved.slice(0, 40).join("\n  "));
  }

  for (const slug of ctx.links) {
    if (!slugSet.has(slug)) {
      errors.push("Rendered link target is missing: " + slug);
    }
  }

  rmDir(OUT);
  ensureDir(OUT);

  const requiredSrc = ["index.html", "styles.css", "app.js", "favicon.svg"];
  for (const name of requiredSrc) {
    const from = path.join(SITE_SRC, name);
    if (!fs.existsSync(from)) errors.push("Missing site source file: site/" + name);
    else fs.copyFileSync(from, path.join(OUT, name));
  }

  fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
  const payload = JSON.stringify(data).replace(/</g, "\\u003c");
  fs.writeFileSync(path.join(OUT, "data.js"), "window.GUIDE_DATA = " + payload + ";\n");

  const indexHtml = fs.existsSync(path.join(OUT, "index.html"))
    ? read(path.join(OUT, "index.html"))
    : "";
  if (indexHtml) {
    if (!indexHtml.includes('href="./styles.css"')) {
      errors.push("index.html must load styles with a relative ./ path.");
    }
    if (!indexHtml.includes('src="./app.js"') || !indexHtml.includes('src="./data.js"')) {
      errors.push("index.html must load scripts with relative ./ paths.");
    }
    if (/(?:href|src)="\//.test(indexHtml)) {
      errors.push("index.html contains a root-absolute path.");
    }
    if (/google-analytics|googletagmanager|facebook\.net|hotjar|segment\.com/i.test(indexHtml)) {
      errors.push("index.html loads a tracking script.");
    }
    if (/fonts\.googleapis|fonts\.gstatic/i.test(indexHtml)) {
      errors.push("index.html loads an outside font.");
    }
  }

  const siteJs = fs.existsSync(path.join(OUT, "app.js")) ? read(path.join(OUT, "app.js")) : "";
  if (/document\.cookie|localStorage|sessionStorage/.test(siteJs)) {
    errors.push("app.js stores data in the browser.");
  }

  if (!fs.existsSync(path.join(OUT, ".nojekyll"))) {
    errors.push("_site/.nojekyll is missing.");
  }

  const emitted = walkFiles(OUT, []);
  for (const file of emitted) {
    const rel = path.relative(OUT, file).split(path.sep).join("/");
    if (!ALLOWLIST.has(rel)) {
      errors.push("Disallowed file in _site/: " + rel);
    }
    const base = path.basename(file);
    if (FORBIDDEN_NAMES.includes(base)) {
      errors.push("Internal lab/log file leaked into _site/: " + rel);
    }
  }

  for (const name of ALLOWLIST) {
    if (!fs.existsSync(path.join(OUT, name))) {
      errors.push("Allowlisted file missing from _site/: " + name);
    }
  }

  if (fs.existsSync(path.join(OUT, "data.js"))) {
    const dataJs = read(path.join(OUT, "data.js"));
    if (!dataJs.startsWith("window.GUIDE_DATA = ")) {
      errors.push("data.js did not serialize.");
    }
    if (/"pages":\{\}/.test(dataJs)) {
      errors.push("data.js contains an empty pages object.");
    }
  }

  const leftover = [];
  for (const slug of Object.keys(publicPages)) {
    const html = publicPages[slug].html;
    if (/\[\[[^\]]+\]\]/.test(html)) leftover.push(slug + " still contains wiki brackets");
    if (/(^|\n)#{1,4}\s/.test(html)) leftover.push(slug + " still contains markdown headings");
    const ext = html.match(/<a href="https?:[^"]+"[^>]*>/g) || [];
    for (const tag of ext) {
      if (!/rel="noopener noreferrer"/.test(tag)) {
        leftover.push(slug + " has an external link without rel=noopener noreferrer");
      }
    }
  }
  if (leftover.length) {
    errors.push("HTML checks failed:\n  " + leftover.slice(0, 12).join("\n  "));
  }

  const hashHrefs = [];
  const htmlBlob = Object.values(publicPages)
    .map((page) => page.html)
    .join("\n");
  const hrefRe = /href="#\/(story|page)\/([^"]+)"/g;
  let hrefMatch;
  while ((hrefMatch = hrefRe.exec(htmlBlob))) {
    hashHrefs.push(hrefMatch[2]);
  }
  for (const slug of hashHrefs) {
    if (!slugSet.has(slug)) {
      errors.push("Broken internal hash link: " + slug);
    }
  }

  if (errors.length) {
    errors.forEach((message) => fail(message));
    console.error("Validation failed with " + errors.length + " error(s).");
    process.exit(1);
  }

  console.log(
    "Built _site/ with " +
      data.stats.pages +
      " pages, " +
      data.stats.stories +
      " stories, " +
      data.stats.sources +
      " sources."
  );
  console.log("Validation passed.");
}

build();
