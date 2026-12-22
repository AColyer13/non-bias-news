#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "_site");
const dataPath = path.join(OUT, "data.js");

function fail(message) {
  console.error("LINK ERROR: " + message);
  process.exitCode = 1;
}

if (!fs.existsSync(dataPath)) {
  fail("Missing _site/data.js. Run node scripts/build.js first.");
  process.exit(1);
}

const raw = fs.readFileSync(dataPath, "utf8");
const json = raw.replace(/^window\.GUIDE_DATA = /, "").replace(/;\s*$/, "");
const data = JSON.parse(json);
const slugs = new Set(Object.keys(data.pages || {}));
const errors = [];

const htmlBlob = Object.values(data.pages)
  .map((page) => page.html)
  .join("\n");

const hrefRe = /href="#\/(story|page)\/([^"]+)"/g;
let match;
while ((match = hrefRe.exec(htmlBlob))) {
  if (!slugs.has(match[2])) {
    errors.push("Broken hash link: #/" + match[1] + "/" + match[2]);
  }
}

for (const story of data.stories || []) {
  if (!slugs.has(story.slug)) errors.push("Story missing from pages: " + story.slug);
}

const requiredRoutes = ["start-here", "method", "about", "privacy", "last30days"];
for (const slug of requiredRoutes) {
  if (!slugs.has(slug)) errors.push("Required page missing: " + slug);
}

const indexHtml = fs.readFileSync(path.join(OUT, "index.html"), "utf8");
if (!indexHtml.includes('href="#/page/method"')) {
  errors.push("index.html is missing the method nav link.");
}

if (errors.length) {
  errors.forEach(fail);
  console.error("Link check failed with " + errors.length + " error(s).");
  process.exit(1);
}

console.log("Internal links resolve for " + slugs.size + " pages.");
