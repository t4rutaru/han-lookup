(() => {
  "use strict";

  const FIELDS = [
    { key: "jon",  ja: "音",       en: "Japanese On-yomi",        unihan: "kJapaneseOn",  group: "main" },
    { key: "jkun", ja: "訓",       en: "Japanese Kun-yomi",       unihan: "kJapaneseKun", group: "main" },
    { key: "ja",   ja: "かな",     en: "Japanese (kana)",         unihan: "kJapanese",    group: "main", cls: "is-kana" },
    { key: "koh",  ja: "韓",       en: "Korean Hangul",           unihan: "kHangul",      group: "main", cls: "is-hangul" },
    { key: "ko",   ja: "韓 Yale",  en: "Korean (Yale)",           unihan: "kKorean",      group: "main" },
    { key: "vi",   ja: "越",       en: "Sino-Vietnamese",         unihan: "kVietnamese",  group: "main" },
    { key: "zh",   ja: "普",       en: "Mandarin",                unihan: "kMandarin",    group: "main" },
    { key: "yue",  ja: "粵",       en: "Cantonese Jyutping",      unihan: "kCantonese",   group: "main" },
    { key: "tang", ja: "唐",       en: "Tang (Middle Chinese)",   unihan: "kTang",        group: "main", fmt: "tang" },
    { key: "hyp",   ja: "大字典",  en: "Hanyu Da Zidian",         unihan: "kHanyuPinyin", group: "more" },
    { key: "xhc",   ja: "XHC",     en: "XHC 1983",                unihan: "kXHC1983",     group: "more" },
    { key: "tghz",  ja: "TGHZ",    en: "TGHZ 2013",               unihan: "kTGHZ2013",    group: "more" },
    { key: "pinlu", ja: "頻率",    en: "Hanyu Pinlu (frequency)", unihan: "kHanyuPinlu",  group: "more", fmt: "pinlu" },
    { key: "smszd", ja: "SMSZD",   en: "SMSZD 2012 (粵 / 普)",    unihan: "kSMSZD2012",   group: "more", fmt: "smszd" },
  ];

  const SAMPLE_DATA = {
    meta: { app: "Han Lookup", unicodeVersion: "18.0.0", count: 5, sample: true, embedded: true },
    chars: {
      "漢": { yue: "hon3", def: "the Chinese people, Chinese language", koh: "한", pinlu: "hàn(227)", hyp: "hàn tān",
              ja: "カン タン から", jkun: "KARA", jon: "KAN", ko: "HAN", zh: "hàn", tang: "*xɑ̀n", vi: "hán", xhc: "hàn",
              rs: "85.11", strokes: "14", grade: "4" },
      "字": { yue: "zi6", def: "letter, character, word", koh: "자", pinlu: "zì(676) zi(138)", hyp: "zì",
              ja: "ジ シ あざ あざな やしなう", jkun: "AZA UMU MASU", jon: "JI", ko: "CA", zh: "zì", tghz: "zì",
              tang: "*dzhiə̀", vi: "tự", xhc: "zì", rs: "39.3", strokes: "6", grade: "1" },
      "学": { yue: "hok6", def: "learning, knowledge; school", koh: "학", pinlu: "xué(5640)",
              ja: "ガク カク コウ キョウ まなぶ おしえる", jkun: "MANABU", jon: "GAKU", ko: "HAK", zh: "xué", tghz: "xué",
              xhc: "xué", rs: "39.5", strokes: "8" },
      "越": { yue: "jyut6", def: "exceed, go beyond; the more ...", koh: "월", pinlu: "yuè(958)", hyp: "yuè huó",
              ja: "エツ オチ カツ ガチ こす こえる ここに こし", jkun: "KOERU KOSU", jon: "ETSU OCHI KATSU", ko: "WEL HWAL",
              zh: "yuè", tghz: "yuè", tang: "*hiuæt", vi: "việt", xhc: "yuè", rs: "156.5", strokes: "12", grade: "4" },
      "日": { yue: "jat6", def: "sun; day; daytime", koh: "일", pinlu: "rì(1276)", hyp: "rì",
              ja: "ニチ ジツ ジョク ニキ ひ か ひび", jkun: "HI KA HIBI", jon: "NICHI JITSU", ko: "IL", zh: "rì", tghz: "rì",
              tang: "*njit", vi: "nhật", xhc: "rì", rs: "72.0", strokes: "4", grade: "1" },
    },
  };

  const SAMPLE_QUERIES = ["漢字", "日本語", "越南", "学", "漢字学越日"];
  const DATA_URLS = ["unihan_readings.json", "unihan_sample.json"];

  let HAN_RE;
  try { HAN_RE = new RegExp("\\p{Script=Han}", "u"); }
  catch { HAN_RE = /[⺀-⿟々〇〡-〩〸-〻㐀-䶿一-鿿豈-﫿\u{20000}-\u{323AF}]/u; }

  const $ = (sel, root = document) => root.querySelector(sel);
  const els = {
    form:     $("#search-form"),
    input:    $("#q"),
    clear:    $("#clear-btn"),
    sample:   $("#sample-btn"),
    status:   $("#status"),
    results:  $("#results"),
    empty:    $("#empty-state"),
    toast:    $("#toast"),
    theme:    $("#theme-toggle"),
    footer:   $("#footer-version"),
    template: $("#card-template"),
  };

  const state = {
    data: null,
    source: "none",
    sampleIdx: 0,
    lastQuery: "",
  };

  const fmtNum = (n) => Number(n).toLocaleString("ja-JP");
  const toCodePoint = (ch) => "U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
  const splitValues = (s) => (s || "").split(/\s+/).filter(Boolean);
  const uniqueChars = (str) => {
    const seen = new Set();
    const out = [];
    for (const ch of Array.from(str)) {
      if (HAN_RE.test(ch) && !seen.has(ch)) { seen.add(ch); out.push(ch); }
    }
    return out;
  };
  const countNonHan = (str) => Array.from(str).filter((c) => !HAN_RE.test(c) && !/\s/.test(c)).length;

  let toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    requestAnimationFrame(() => els.toast.classList.add("is-show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-show");
      setTimeout(() => { els.toast.hidden = true; }, 200);
    }, 1400);
  }

  async function copyText(text, label = "Copied!") {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      toast(label);
      return true;
    } catch (err) {
      console.error(err);
      toast("Failed");
      return false;
    }
  }

  function setStatus(html, warn = false) {
    els.status.innerHTML = html;
    els.status.classList.toggle("is-warn", warn);
  }

  async function loadData() {
    if (location.protocol !== "file:") {
      for (const url of DATA_URLS) {
        try {
          const res = await fetch(url, { cache: "force-cache" });
          if (!res.ok) continue;
          const json = await res.json();
          if (!json || typeof json.chars !== "object") continue;
          state.data = json;
          state.source = json.meta && json.meta.sample ? "sample-file" : "full";
          return;
        } catch (err) {
        }
      }
    }
    state.data = SAMPLE_DATA;
    state.source = "embedded";
  }

  function describeSource() {
    const meta = (state.data && state.data.meta) || {};
    const count = Object.keys(state.data.chars).length;
    const ver = meta.unicodeVersion && meta.unicodeVersion !== "unknown" ? `Unicode ${meta.unicodeVersion}` : "Unicode";
    if (state.source === "full") {
      setStatus(`<span class="dot"></span>${ver} · ${fmtNum(count)} 字`);
      els.footer.textContent = ver;
    } else {
      setStatus(`<span class="dot"></span>サンプル · ${Object.keys(state.data.chars).join(" ")}`, true);
      els.footer.textContent = `${ver} · sample`;
    }
  }

  function makeChip(text, { sub, star, cls, title } = {}) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (cls ? ` ${cls}` : "");
    b.dataset.copy = text;
    b.title = title || "Copy";
    if (star) {
      const s = document.createElement("span");
      s.className = "chip-star";
      s.textContent = "★";
      s.title = "唐詩頻出";
      b.appendChild(s);
    }
    b.appendChild(document.createTextNode(text));
    if (sub) {
      const span = document.createElement("span");
      span.className = "chip-sub";
      span.textContent = sub;
      b.appendChild(span);
    }
    return b;
  }

  function renderValue(field, raw, dd) {
    const values = splitValues(raw);
    if (!values.length) {
      const em = document.createElement("span");
      em.className = "empty-mark";
      em.textContent = "—";
      em.setAttribute("aria-label", "データなし");
      dd.appendChild(em);
      return [];
    }
    const plain = [];
    for (const v of values) {
      let chip;
      if (field.fmt === "pinlu") {
        const m = v.match(/^(.*?)\((\d+)\)$/);
        chip = m ? makeChip(m[1], { sub: m[2], title: `Copy (頻度 ${m[2]})` }) : makeChip(v);
        plain.push(m ? m[1] : v);
      } else if (field.fmt === "tang") {
        const star = v.startsWith("*");
        const t = star ? v.slice(1) : v;
        chip = makeChip(t, { star });
        plain.push(t);
      } else if (field.fmt === "smszd") {
        const m = v.match(/^(.*?)([粵普])$/);
        chip = m ? makeChip(m[1], { sub: m[2] }) : makeChip(v);
        plain.push(m ? m[1] : v);
      } else {
        chip = makeChip(v, { cls: field.cls });
        plain.push(v);
      }
      dd.appendChild(chip);
    }
    return plain;
  }

  function renderReading(field, entry, dl, plainOut) {
    const raw = entry[field.key];
    const row = document.createElement("div");
    row.className = "reading";

    const dt = document.createElement("dt");
    dt.textContent = field.ja;
    dt.title = `${field.en} · ${field.unihan}`;

    const dd = document.createElement("dd");
    const plain = renderValue(field, raw, dd);

    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "icon-btn copy-btn";
    copy.setAttribute("aria-label", `Copy ${field.en}`);
    copy.title = "Copy";
    copy.dataset.copy = plain.join(" ");
    copy.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

    if (!plain.length) row.classList.add("is-empty");
    else plainOut.push(`${field.en}: ${plain.join(" ")}`);

    row.append(dt, dd, copy);
    dl.appendChild(row);
    return plain.length > 0;
  }

  function renderCard(ch) {
    const entry = state.data.chars[ch];
    const frag = els.template.content.cloneNode(true);
    const card = $(".card", frag);
    const cp = toCodePoint(ch);

    $(".glyph", frag).textContent = ch;
    $(".codepoint", frag).textContent = cp;
    card.dataset.char = ch;

    const badges = $(".badges", frag);
    const def = $(".definition", frag);
    const plainLines = [`${ch} ${cp}`];

    if (!entry) {
      card.classList.add("is-missing");
      def.textContent = "—";
      def.classList.add("is-empty");
      def.title = state.source === "full" ? "Unihan 未収録" : "サンプル未収録";
      $(".copy-all", frag).dataset.copy = plainLines.join("\n");
      return frag;
    }

    const badgeDefs = [
      entry.strokes && { t: `${entry.strokes}画`, title: "kTotalStrokes" },
      entry.rs      && { t: entry.rs, title: "kRSUnicode (部首.残画)" },
    ].filter(Boolean);
    for (const b of badgeDefs) {
      const s = document.createElement("span");
      s.className = "badge";
      s.textContent = b.t;
      s.title = b.title;
      badges.appendChild(s);
    }

    if (entry.def) {
      def.textContent = entry.def;
      plainLines.push(entry.def);
    } else {
      def.textContent = "—";
      def.classList.add("is-empty");
    }

    const dlMain = $(".readings:not(.readings-more)", frag);
    const dlMore = $(".readings-more", frag);
    let moreHas = false;
    for (const f of FIELDS) {
      const has = renderReading(f, entry, f.group === "main" ? dlMain : dlMore, plainLines);
      if (f.group === "more" && has) moreHas = true;
    }
    if (!moreHas) $(".more", frag).remove();

    $(".copy-all", frag).dataset.copy = plainLines.join("\n");
    return frag;
  }

  function render(query) {
    const chars = uniqueChars(query);
    const skipped = countNonHan(query);

    for (const n of Array.from(els.results.children)) {
      if (n !== els.empty && n.id !== "results-heading") n.remove();
    }

    if (!chars.length) {
      els.empty.hidden = false;
      if (query.trim()) {
        const notice = document.createElement("p");
        notice.className = "notice";
        notice.textContent = "漢字なし";
        els.results.insertBefore(notice, els.empty);
      }
      return;
    }
    els.empty.hidden = true;

    if (skipped > 0) {
      const notice = document.createElement("p");
      notice.className = "notice";
      notice.textContent = `漢字以外 ${skipped} 字を除外`;
      els.results.appendChild(notice);
    }

    const frag = document.createDocumentFragment();
    chars.forEach((ch, i) => {
      const card = renderCard(ch);
      $(".card", card).style.animationDelay = `${Math.min(i, 10) * 30}ms`;
      frag.appendChild(card);
    });
    els.results.appendChild(frag);
  }

  function search(query, { pushHistory = true } = {}) {
    query = (query || "").trim();
    els.input.value = query;
    els.clear.hidden = !query;
    state.lastQuery = query;

    const url = new URL(location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    const next = url.pathname + url.search + url.hash;
    const cur = location.pathname + location.search + location.hash;
    if (next !== cur) {
      if (pushHistory) history.pushState({ q: query }, "", next);
      else history.replaceState({ q: query }, "", next);
    }

    document.title = "Han Lookup";
    render(query);
  }

  function queryFromURL() {
    return new URLSearchParams(location.search).get("q") || "";
  }

  const THEME_KEY = "hanlookup.theme";
  function applyTheme(theme) {
    if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
  }
  function currentTheme() {
    const explicit = document.documentElement.dataset.theme;
    if (explicit) return explicit;
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch { }
    applyTheme(saved);
    els.theme.addEventListener("click", () => {
      const next = currentTheme() === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch { }
    });
  }

  function bindEvents() {
    els.form.addEventListener("submit", (e) => {
      e.preventDefault();
      search(els.input.value);
    });

    let typingTimer = null;
    els.input.addEventListener("input", () => {
      els.clear.hidden = !els.input.value;
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => {
        if (els.input.value.trim() !== state.lastQuery) search(els.input.value, { pushHistory: false });
      }, 180);
    });

    els.clear.addEventListener("click", () => {
      search("");
      els.input.focus();
    });

    els.sample.addEventListener("click", () => {
      const q = SAMPLE_QUERIES[state.sampleIdx % SAMPLE_QUERIES.length];
      state.sampleIdx += 1;
      search(q);
    });

    els.results.addEventListener("click", (e) => {
      const target = e.target.closest("[data-copy]");
      if (!target) return;
      const text = target.dataset.copy;
      if (!text) return;
      copyText(text, "Copied!");
    });

    window.addEventListener("popstate", () => search(queryFromURL(), { pushHistory: false }));

    document.addEventListener("keydown", (e) => {
      const inField = e.target === els.input;
      if (e.key === "/" && !inField && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        els.input.focus();
        els.input.select();
      } else if (e.key === "Escape" && inField && els.input.value) {
        search("");
      }
    });
  }

  async function init() {
    initTheme();
    bindEvents();

    const initial = queryFromURL();
    if (initial) els.input.value = initial;

    await loadData();
    describeSource();
    search(initial, { pushHistory: false });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
