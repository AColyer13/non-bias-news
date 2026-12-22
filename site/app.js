(function () {
  "use strict";

  var data = window.GUIDE_DATA;
  var main = document.getElementById("main");
  var searchInput = document.getElementById("search-input");
  var searchPanel = document.getElementById("search-panel");
  var header = document.querySelector(".site-header");
  var navToggle = document.querySelector(".nav-toggle");

  var state = {
    query: "",
    region: "all",
  };

  function clip(text, limit) {
    var value = String(text || "");
    if (value.length <= limit) return value;
    return value.slice(0, limit - 1).replace(/\s+\S*$/, "") + "…";
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pageBySlug(slug) {
    return data.pages[slug] || null;
  }

  function storyBySlug(slug) {
    for (var i = 0; i < data.stories.length; i += 1) {
      if (data.stories[i].slug === slug) return data.stories[i];
    }
    return null;
  }

  function parseHash() {
    var raw = (location.hash || "#/").replace(/^#/, "");
    if (!raw || raw === "/" || raw === "main") return { name: "home" };
    var parts = raw.replace(/^\//, "").split("/");
    return { name: parts[0] || "home", slug: parts[1] ? decodeURIComponent(parts[1]) : "" };
  }

  function setNav(name) {
    var links = document.querySelectorAll(".site-nav a");
    for (var i = 0; i < links.length; i += 1) {
      var current = links[i].getAttribute("data-nav") === name;
      if (current) links[i].setAttribute("aria-current", "page");
      else links[i].removeAttribute("aria-current");
    }
  }

  function badge(tone, label) {
    return '<span class="badge ' + escapeHtml(tone || "plain") + '">' + escapeHtml(label) + "</span>";
  }

  function statusBadge(page) {
    return badge(page.statusTone, page.badgeLabel || page.evidenceStatus || "Reader entry");
  }

  function filteredStories() {
    return data.stories.filter(function (story) {
      if (state.region !== "all" && story.region !== state.region) return false;
      if (state.query) {
        var hay = (story.name + " " + story.title + " " + story.summary + " " + story.region + " " + story.places).toLowerCase();
        if (hay.indexOf(state.query) === -1) return false;
      }
      return true;
    });
  }

  function stat(value, label) {
    return '<div class="stat"><b>' + escapeHtml(String(value)) + "</b><span>" + escapeHtml(label) + "</span></div>";
  }

  function pathCard(href, title, summary) {
    return (
      '<a class="path-card" href="' +
      href +
      '"><h2>' +
      escapeHtml(title) +
      "</h2><p>" +
      escapeHtml(clip(summary, 180)) +
      "</p></a>"
    );
  }

  function card(href, title) {
    var slug = href.split("/").pop();
    var page = pageBySlug(slug);
    return (
      '<a class="card" href="' +
      href +
      '"><h2>' +
      escapeHtml(title) +
      "</h2><p>" +
      escapeHtml(page ? page.summary : "") +
      "</p></a>"
    );
  }

  function renderHome() {
    setNav("home");
    var start = pageBySlug("start-here");
    var method = pageBySlug("method");
    var first = data.stories[0];

    main.innerHTML =
      '<section class="hero">' +
      "<div>" +
      '<p class="kicker">Major stories, read across outlets</p>' +
      "<h1>NON-BIAS NEWS</h1>" +
      '<p class="lede">Each story is read from several major news articles and, where possible, from a primary source. The reader then states where bias comes from, flags claims that lack evidence, and offers a plain rewrite of what the evidence supports.</p>' +
      "</div>" +
      '<div class="stat-grid">' +
      stat(data.stats.stories, "Stories") +
      stat(data.stats.sources, "Sources opened") +
      stat(data.stats.regions, "Regions") +
      stat(data.stats.pages, "Pages") +
      "</div>" +
      "</section>" +
      '<p class="note">A claim is treated as grounded only when a named source supports it. Anything else is marked biased or unverified. These judgments are themselves judgments. Read the <a href="#/page/method">method</a> and check the linked sources.</p>' +
      '<div class="path-grid">' +
      pathCard("#/page/start-here", "Start here", start ? start.summary : "How to use this reader.") +
      pathCard("#/page/method", "How bias is judged", method ? method.summary : "The rules used on every story.") +
      pathCard(first ? "#/story/" + first.slug : "#/stories", first ? first.name : "Stories", first ? first.summary : "The current briefing.") +
      "</div>" +
      '<h2 class="section-title">Stories in this briefing</h2>' +
      '<div class="card-list">' +
      data.stories
        .map(function (story) {
          return (
            '<a class="card" href="#/story/' +
            encodeURIComponent(story.slug) +
            '"><h2>' +
            escapeHtml(story.name) +
            "</h2><p>" +
            escapeHtml(story.summary) +
            "</p></a>"
          );
        })
        .join("") +
      "</div>" +
      '<h2 class="section-title">Trust pages</h2>' +
      '<div class="card-list">' +
      card("#/page/privacy", "Privacy and security") +
      card("#/page/about", "Authorship, limits, and corrections") +
      card("#/page/last30days", "How last30days-skill was used") +
      "</div>";
  }

  function relatedList(slugs, emptyLabel) {
    if (!slugs || !slugs.length) return "<p>" + escapeHtml(emptyLabel) + "</p>";
    return (
      "<ul>" +
      slugs
        .map(function (slug) {
          var page = pageBySlug(slug);
          var href = page && page.isStory ? "#/story/" + slug : "#/page/" + slug;
          var label = page ? page.name : slug;
          return '<li><a href="' + href + '">' + escapeHtml(label) + "</a></li>";
        })
        .join("") +
      "</ul>"
    );
  }

  function neighborStories(slug) {
    var index = -1;
    for (var i = 0; i < data.stories.length; i += 1) {
      if (data.stories[i].slug === slug) index = i;
    }
    return {
      prev: index > 0 ? data.stories[index - 1] : null,
      next: index >= 0 && index < data.stories.length - 1 ? data.stories[index + 1] : null,
    };
  }

  function renderStory(slug) {
    var page = pageBySlug(slug);
    var story = storyBySlug(slug);
    if (!page || !story) {
      renderMissing(slug);
      return;
    }
    setNav("stories");
    var neighbors = neighborStories(slug);
    document.title = story.name + " · NON-BIAS NEWS";
    main.innerHTML =
      '<article class="profile">' +
      '<aside class="facts">' +
      "<h2>Story facts</h2>" +
      "<dl>" +
      "<dt>Story</dt><dd>" +
      escapeHtml(story.name) +
      "</dd>" +
      "<dt>Places</dt><dd>" +
      escapeHtml(story.places) +
      "</dd>" +
      "<dt>Region</dt><dd>" +
      escapeHtml(story.region) +
      "</dd>" +
      "<dt>As of</dt><dd>" +
      escapeHtml(story.asOf) +
      "</dd>" +
      "<dt>Evidence</dt><dd>" +
      statusBadge(page) +
      "</dd>" +
      "</dl>" +
      "<h2>Sources read</h2>" +
      relatedList(story.relatedSources, "No source page is linked from this story.") +
      "</aside>" +
      '<div class="reader">' +
      '<p class="kicker">Story briefing</p>' +
      "<h1>" +
      escapeHtml(story.name) +
      "</h1>" +
      '<p class="meta-line">' +
      escapeHtml(story.places) +
      " · " +
      escapeHtml(story.asOf) +
      "</p>" +
      '<div class="prose">' +
      page.html +
      "</div>" +
      '<div class="pager">' +
      (neighbors.prev
        ? '<a href="#/story/' + neighbors.prev.slug + '">← ' + escapeHtml(neighbors.prev.name) + "</a>"
        : "<span></span>") +
      (neighbors.next
        ? '<a href="#/story/' + neighbors.next.slug + '">' + escapeHtml(neighbors.next.name) + " →</a>"
        : "<span></span>") +
      "</div>" +
      "</div>" +
      "</article>";
  }

  function renderWikiPage(slug) {
    var page = pageBySlug(slug);
    if (!page) {
      renderMissing(slug);
      return;
    }
    if (page.isStory) {
      location.hash = "#/story/" + slug;
      return;
    }
    var navName =
      page.folder === "sources"
        ? "sources"
        : slug === "method"
          ? "method"
          : slug === "about" || slug === "privacy" || slug === "last30days"
            ? "about"
            : "home";
    setNav(navName);
    document.title = page.name + " · NON-BIAS NEWS";
    main.innerHTML =
      '<article class="reader">' +
      '<p class="kicker">' +
      escapeHtml(page.kind) +
      "</p>" +
      "<h1>" +
      escapeHtml(page.title || page.name) +
      "</h1>" +
      "<p>" +
      statusBadge(page) +
      "</p>" +
      '<div class="prose">' +
      page.html +
      "</div>" +
      "</article>";
  }

  function renderStories() {
    setNav("stories");
    var stories = filteredStories();
    var regionOptions = ['<option value="all">All regions</option>']
      .concat(
        data.regions.map(function (region) {
          return (
            '<option value="' +
            escapeHtml(region) +
            '"' +
            (state.region === region ? " selected" : "") +
            ">" +
            escapeHtml(region) +
            "</option>"
          );
        })
      )
      .join("");

    document.title = "Stories · NON-BIAS NEWS";
    main.innerHTML =
      '<p class="kicker">Briefing of 22 December 2026</p>' +
      '<h1 class="page-title">Stories</h1>' +
      '<p class="lede">Eight major stories from several parts of the world. Each page names the outlets read, flags bias, and ends with a plain rewrite.</p>' +
      '<div class="toolbar" id="filters">' +
      '<label class="sr-only" for="region-filter">Filter by region</label>' +
      '<select id="region-filter" aria-label="Filter by region">' +
      regionOptions +
      "</select>" +
      "</div>" +
      '<p class="kicker">' +
      stories.length +
      " entries</p>" +
      '<div class="people-list">' +
      (stories.length
        ? stories.map(renderStoryItem).join("")
        : '<p class="empty">No story matches these filters.</p>') +
      "</div>";

    var region = document.getElementById("region-filter");
    if (region) {
      region.addEventListener("change", function () {
        state.region = region.value;
        renderStories();
      });
    }
  }

  function renderStoryItem(story) {
    return (
      '<a class="story-item" href="#/story/' +
      encodeURIComponent(story.slug) +
      '">' +
      '<div class="year-col">' +
      escapeHtml(story.asOf) +
      "</div>" +
      "<div><h2>" +
      escapeHtml(story.name) +
      "</h2><p>" +
      escapeHtml(clip(story.summary, 220)) +
      '</p><span class="field-line">' +
      escapeHtml(story.places) +
      "</span></div>" +
      "</a>"
    );
  }

  function renderSources() {
    setNav("sources");
    document.title = "Sources · NON-BIAS NEWS";
    main.innerHTML =
      '<p class="kicker">Opened for this briefing</p>' +
      '<h1 class="page-title">Sources</h1>' +
      '<p class="lede">Every factual statement on a story page traces to one of these notes. Each note names the outlet, the date, and the URL that was opened.</p>' +
      '<div class="card-list">' +
      data.sources
        .map(function (item) {
          return (
            '<a class="card" href="#/page/' +
            item.slug +
            '"><h2>' +
            escapeHtml(item.name) +
            "</h2><p>" +
            escapeHtml(item.summary) +
            "</p></a>"
          );
        })
        .join("") +
      "</div>";
  }

  function renderAbout() {
    setNav("about");
    var about = pageBySlug("about");
    if (about) {
      renderWikiPage("about");
      return;
    }
    renderMissing("about");
  }

  function renderMissing(slug) {
    setNav("");
    document.title = "Not found · NON-BIAS NEWS";
    main.innerHTML =
      '<article class="reader"><h1>Page not found</h1><p>No page matches <code>' +
      escapeHtml(slug || "") +
      '</code>.</p><p><a href="#/">Return to the start</a></p></article>';
  }

  function renderSearchResults(query) {
    var q = query.trim().toLowerCase();
    if (!q) {
      searchPanel.hidden = true;
      searchPanel.innerHTML = "";
      return;
    }
    var hits = [];
    Object.keys(data.pages).forEach(function (slug) {
      var page = data.pages[slug];
      if (page.searchText.indexOf(q) !== -1 || page.name.toLowerCase().indexOf(q) !== -1) {
        hits.push(page);
      }
    });
    hits.sort(function (a, b) {
      var aName = a.name.toLowerCase();
      var bName = b.name.toLowerCase();
      var aStory = a.isStory && aName.indexOf(q) !== -1;
      var bStory = b.isStory && bName.indexOf(q) !== -1;
      if (aStory !== bStory) return aStory ? -1 : 1;
      var aExact = aName === q || aName.indexOf(q) === 0;
      var bExact = bName === q || bName.indexOf(q) === 0;
      if (aExact !== bExact) return aExact ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    hits = hits.slice(0, 12);
    searchPanel.hidden = false;
    searchPanel.innerHTML =
      '<div class="panel-card">' +
      (hits.length
        ? hits
            .map(function (page) {
              var href = page.isStory ? "#/story/" + page.slug : "#/page/" + page.slug;
              return (
                '<a class="search-hit" href="' +
                href +
                '"><strong>' +
                escapeHtml(page.name) +
                "</strong><span>" +
                escapeHtml(page.summary || page.title) +
                "</span></a>"
              );
            })
            .join("")
        : '<p class="empty">No page matches that search.</p>') +
      "</div>";
  }

  function render() {
    var route = parseHash();
    header.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    searchPanel.hidden = true;
    if (route.name === "home") {
      document.title = "NON-BIAS NEWS";
      renderHome();
    } else if (route.name === "story") {
      renderStory(route.slug);
    } else if (route.name === "page") {
      renderWikiPage(route.slug);
    } else if (route.name === "stories") {
      renderStories();
    } else if (route.name === "sources") {
      renderSources();
    } else if (route.name === "about") {
      renderAbout();
    } else if (route.name === "method") {
      renderWikiPage("method");
    } else {
      renderMissing(route.name);
    }
    if (render.didNavigate) {
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    render.didNavigate = true;
  }

  if (!data || !data.pages) {
    main.innerHTML = "<p>The site data failed to load.</p>";
    return;
  }

  document.getElementById("skip-link").addEventListener("click", function (event) {
    event.preventDefault();
    main.focus();
  });

  navToggle.addEventListener("click", function () {
    var open = header.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });

  document.getElementById("search-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var first = searchPanel.querySelector(".search-hit");
    if (first) {
      location.hash = first.getAttribute("href").replace(/^#/, "");
      searchPanel.hidden = true;
    }
  });

  searchInput.addEventListener("input", function () {
    state.query = searchInput.value.trim().toLowerCase();
    renderSearchResults(searchInput.value);
    if (parseHash().name === "stories") renderStories();
  });

  searchPanel.addEventListener("click", function () {
    searchPanel.hidden = true;
  });

  window.addEventListener("hashchange", render);
  render();
})();
