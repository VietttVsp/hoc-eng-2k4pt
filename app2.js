/* Tiếng Anh Hàng Hải – bản web, phần 2: nội dung trực tuyến, thuyết trình, đề Word, thu âm MSI, báo cáo cả đài, quản trị. */
"use strict";
const DEFAULT_SCH = { test_months: [3, 6, 9, 12], open_day: 1, close_day: 10, mode: "schedule", monthly_required: 0, review_from: "2027-01", nav_required: true, nav_pass_percent: 80 };
const LIVE_KEY = "me_live";
const ss = { get(k) { try { return sessionStorage.getItem(k) || ""; } catch (e) { return ""; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };

/* ---------------------------------------------------------------- gọi Apps Script */
async function apiGet(q) {
  const r = await fetch(CFG.APPS_SCRIPT_URL + "?" + new URLSearchParams(q));
  return r.json();
}
async function apiPost(body) {
  const r = await fetch(CFG.APPS_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
  return r.json();
}
const ERR = { key: "Sai mật khẩu/mã.", "qua-lon": "Dữ liệu quá lớn.", "file-qua-lon": "Bản thu quá lớn (tối đa khoảng 6 MB).", "khong-thay-file": "Không thấy file bản thu.",
  "muc-khong-hop-le": "Mục dữ liệu không hợp lệ.", "thieu-du-lieu": "Thiếu dữ liệu.", token: "TOKEN trong config.js chưa trùng Code.gs." };
const errText = j => ERR[j && j.error] || (j && j.error) || "Không kết nối được máy chủ.";

/* ---------------------------------------------------------------- nội dung do quản trị sửa (lưu trên Drive) */
function applyContent(c) {
  ["distress", "spelling", "daily", "scenarios", "tests", "reviews", "schedule", "nav", "presentation", "termsets", "roster"].forEach(k => { if (c && c[k] !== undefined) D[k] = c[k]; });
  D.termsets = D.termsets || D.sets.filter(s => !s.kind);
  D.sets = D.termsets.concat(D.daily.map(t => ({ id: t.id, title: "Giao tiếp – " + t.title, terms: t.terms, pass_percent: t.pass_percent || 80,
    kind: "Tiếng Anh giao tiếp", sentences: t.sentences || [], sentence_pass_percent: t.pass_percent || 80 })));
  Object.assign(SCH, DEFAULT_SCH, D.schedule || {});
  if (c && c._updated) D.version = "nd" + c._updated.replace(/\D/g, "").slice(2, 10);
}
function applyCached() { const c = store.get(LIVE_KEY, null); applyContent(c && c.content ? c.content : {}); }
async function loadLive() {
  if (!CFG.APPS_SCRIPT_URL) return;
  try {
    const j = await apiGet({ action: "content" }); if (!j || !j.ok) return;
    const old = store.get(LIVE_KEY, null);
    store.set(LIVE_KEY, { updated: j.updated, content: j.content });
    if (!old || old.updated !== j.updated) {
      applyContent(j.content); paintSync();
      const f = $app.firstChild;
      if (f && f.classList && f.classList.contains("stage") && user) home();   // đang ở trang chủ thì vẽ lại
    }
  } catch (e) { /* offline: dùng bản đã lưu */ }
}
const adminKey = () => ss.get("me_admin");

/* ---------------------------------------------------------------- thuyết trình (Reveal.js) */
function slideSection(s) {
  const k = s.kind || "bullets", sec = h("section");
  if (k === "title") { sec.className = "cover"; sec.dataset.backgroundGradient = "linear-gradient(135deg,#02060c,#0b3a63)"; sec.append(h("h1", {}, s.title || ""), h("p", { class: "sub" }, s.subtitle || "")); }
  else if (k === "section") { sec.className = "cover"; sec.dataset.backgroundGradient = "linear-gradient(135deg,#0a3a63,#1fa3a8)"; sec.append(h("p", { class: "sub" }, s.title || ""), h("h1", {}, s.subtitle || "")); }
  else {
    sec.append(h("h2", {}, s.title || ""));
    if (k === "bullets") sec.append(h("ul", {}, (s.bullets || []).map(b2 => h("li", { class: "fragment" }, b2))));
    else if (k === "table" || k === "qa") {
      const cols = s.columns && s.columns.length ? s.columns : (k === "qa" ? ["English", "Tiếng Việt"] : []);
      sec.append(h("table", { class: "t" }, cols.length ? h("tr", {}, cols.map(c => h("th", {}, c))) : "", (s.rows || []).map(r => h("tr", {}, r.map(c => h("td", {}, String(c)))))));
    } else if (k === "grid") {
      sec.append(h("div", { class: "sgrid", style: `grid-template-columns:repeat(${s.cols || 5},1fr)` }, (s.items || []).map(it => h("div", {}, h("b", {}, it[0]), h("span", {}, it[1] || "")))));
      if (s.note) sec.append(h("p", { class: "note" }, s.note));
    }
  }
  return sec;
}
function presentPage() {
  const sl = (D.presentation || {}).slides || [];
  show(backBtn(home), h("h1", {}, (D.presentation && D.presentation.title) || "Thuyết trình"),
    h("p", { class: "muted" }, `${sl.length} slide. Dùng phím ←/→ hoặc vuốt; phím O xem tổng quan tất cả slide, F toàn màn hình, Esc thoát.`),
    h("div", { class: "hrow" }, h("button", { class: "btn btn-primary", onclick: () => slideshow(sl, 0) }, h("i", { class: "bi bi-play-fill" }), "Trình chiếu từ đầu")),
    h("div", { class: "card" }, sl.map((s, i) => h("div", { class: "hrow", style: "margin:4px 0;cursor:pointer", onclick: () => slideshow(sl, i) }, h("span", { class: "numb" }, i + 1), s.title || s.subtitle || "(slide)"))));
}
function slideshow(sl, i0) {
  if (!sl.length || !window.Reveal) return;
  const ov = h("div", { class: "show" }), rv = h("div", { class: "reveal" }), sld = h("div", { class: "slides" });
  sl.forEach(s => sld.append(slideSection(s))); rv.append(sld);
  const x = h("button", { class: "btn btn-light x", title: "Thoát (Esc)", onclick: () => close() }, h("i", { class: "bi bi-x-lg" }));
  ov.append(x, rv); document.body.append(ov);
  const deck = new Reveal(rv, { embedded: true, hash: false, controls: true, progress: true, slideNumber: "c/t", transition: "slide", center: true, width: 1280, height: 720,
    margin: 0.06, touch: true, overview: true, keyboard: { 27: null }, help: false });
  const close = () => { document.removeEventListener("keydown", esc, true); try { deck.destroy(); } catch (e) {} ov.remove(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  const esc = e => { if (e.key === "Escape") { if (deck.isOverview()) deck.toggleOverview(false); else close(); e.stopPropagation(); } else if (e.key === "f" || e.key === "F") { if (!document.fullscreenElement) ov.requestFullscreen && ov.requestFullscreen().catch(() => {}); else document.exitFullscreen(); } };
  document.addEventListener("keydown", esc, true);
  deck.initialize().then(() => deck.slide(i0));
  window.__deck = deck;
  if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {});
}

/* ---------------------------------------------------------------- đề Word */
function examsPage() {
  const ex = D.exams || [];
  show(backBtn(home), h("h1", {}, "Đề kiểm tra (Word)"),
    h("p", { class: "muted" }, "Tải đề để làm trong buổi đào tạo quý. Đáp án do người phụ trách giữ."),
    h("div", { class: "grid" }, ex.map(e => h("div", { class: "card" }, h("b", {}, e.title), h("p", { class: "muted" }, e.quarter ? `Quý ${ROMAN[e.quarter]}` : "Cuối năm"),
      h("a", { class: "btn btn-primary", href: "dethi/" + e.file, download: e.file }, h("i", { class: "bi bi-download" }), "Tải đề")))));
}

/* ---------------------------------------------------------------- thu âm MSI */
function navTitle(item) { const d = today(); return `${d.getFullYear()} Quý ${ROMAN[Math.floor(d.getMonth() / 3) + 1]} – ${item.title}`; }
/* mỗi quý hệ thống chọn ngẫu nhiên một bản tin MSI (cả đài cùng một bản); các quý trong năm không trùng nhau */
function msiOf(year, quarter) {
  const items = (D.nav && D.nav.items) || []; if (!items.length) return null;
  const idx = items.map((_, i) => i); let seed = (year * 2654435761) >>> 0;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return items[idx[(quarter - 1) % idx.length]];
}
function navPage() {
  const d = today(), q = Math.floor(d.getMonth() / 3) + 1, item = msiOf(d.getFullYear(), q);
  if (!item) return show(backBtn(home), h("h1", {}, "Thu âm bản tin MSI"), h("p", {}, "Chưa có bản tin nào."));
  if (!testWindow(d).open) {
    const nm = (SCH.test_months || []).slice().sort((x, y) => x - y).find(m => m > d.getMonth() + 1) || (SCH.test_months || [3])[0];
    return show(backBtn(home), h("h1", {}, "Thu âm bản tin MSI"), h("div", { class: "card" }, h("h2", { style: "margin-top:0" }, "Chưa đến tháng thu âm"),
      h("p", {}, `Thu âm bản tin MSI mở từ ngày ${SCH.open_day} đến hết ngày ${SCH.close_day} của tháng ${SCH.test_months.join(", ")}.` + (testWindow(d).next ? ` Lần tới: ${testWindow(d).next.toLocaleDateString("vi-VN")}.` : "")), h("p", { class: "muted" }, "Các thời gian khác, bạn vào mục Ôn tập để luyện thêm.")));
  }
  const title = navTitle(item), done = store.get("me_hist_" + user, []).filter(r => r.kind === "Thu âm NAV" && r.title === title);
  show(backBtn(home), h("h1", {}, "Thu âm bản tin MSI"),
    h("p", { class: "muted" }, "Đọc rõ ràng bản tin MSI của quý, thu âm, nghe lại rồi bấm Nộp bài. Người phụ trách chấm điểm riêng và đưa vào báo cáo quý."),
    h("div", { class: "card" }, h("h2", { style: "margin-top:0" }, `Bản tin quý ${ROMAN[q]}/${d.getFullYear()}`), h("p", {}, item.title),
      done.length ? h("p", { class: "pass" }, `Bạn đã nộp ${done.length} bản thu (gần nhất ${done[done.length - 1].time}). Có thể nộp lại nếu cần.`) : "",
      h("div", { class: "hrow" }, btn(done.length ? "Thu âm lại" : "Bắt đầu thu âm", "primary", () => navRecord(item)))));
}
function navRecord(item) {
  const title = navTitle(item), type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
  let stream = null, rec = null, chunks = [], blob = null, timer = null, t0 = 0, sending = false;
  const status = h("p", { class: "muted" }), play = h("audio", { controls: true, style: "width:100%;display:none" }), out = h("div");
  const bStart = btn("● Bắt đầu thu", "primary", start), bStop = btn("■ Dừng", "", stop), bSend = btn("⬆ Nộp bài", "primary", send), bRe = btn("Thu lại", "", reset);
  const cleanup = () => { clearInterval(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  async function start() {
    if (!window.MediaRecorder || !navigator.mediaDevices) return status.textContent = "Trình duyệt này không hỗ trợ thu âm. Hãy dùng Chrome, Edge hoặc Safari mới.";
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return status.textContent = "Không mở được micro. Hãy cho phép trình duyệt dùng micro (biểu tượng ổ khóa cạnh thanh địa chỉ)."; }
    chunks = []; rec = new MediaRecorder(stream, type ? { mimeType: type } : {});
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => { cleanup(); blob = new Blob(chunks, { type: rec.mimeType || type || "audio/webm" }); play.src = URL.createObjectURL(blob); play.style.display = "";
      status.textContent = `Đã thu ${Math.round((Date.now() - t0) / 1000)} giây. Nghe lại; nếu chưa ưng ý bấm Thu lại.`; bStart.hidden = true; bStop.hidden = true; bSend.hidden = false; bRe.hidden = false; };
    rec.start(); t0 = Date.now(); bStart.hidden = true; bStop.hidden = false;
    timer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); status.textContent = `● Đang thu… ${s} giây`; if (s >= 240) stop(); }, 500);
  }
  function stop() { if (rec && rec.state !== "inactive") rec.stop(); }
  function reset() { blob = null; play.style.display = "none"; play.removeAttribute("src"); bStart.hidden = false; bSend.hidden = true; bRe.hidden = true; status.textContent = ""; out.replaceChildren(); }
  const toB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(b); });
  async function send() {
    if (sending || !blob) return;
    if (!CFG.APPS_SCRIPT_URL) return out.replaceChildren(banner(false, "Chưa nối Google Drive", "Chưa có APPS_SCRIPT_URL trong config.js."));
    sending = true; bSend.disabled = true; status.textContent = "Đang gửi…";
    try {
      const rec2 = { id: uid(), time: nowStr(), name: user, title, mime: blob.type, audio: await toB64(blob), v: D.version || "" };
      const j = await apiPost({ action: "nav_upload", token: CFG.TOKEN || "", record: rec2 });
      if (!j.ok) throw new Error(errText(j));
      const hist = store.get("me_hist_" + user, []); hist.push({ id: rec2.id, time: rec2.time, name: user, kind: "Thu âm NAV", title, correct: 0, total: 0, source: "web" }); store.set("me_hist_" + user, hist);
      out.replaceChildren(banner(true, "Đã nộp bài thu âm", "Người phụ trách sẽ chấm điểm và bổ sung vào báo cáo quý.")); bSend.hidden = true; bRe.hidden = true; status.textContent = "";
    } catch (e) {
      out.replaceChildren(banner(false, "Chưa gửi được", String(e.message || e) + " Bạn bấm Nộp bài lại hoặc tải bản thu về máy để gửi qua cách khác."),
        h("a", { class: "btn btn-outline-secondary", href: URL.createObjectURL(blob), download: "MSI_" + user.replace(/\s+/g, "_") + ".webm" }, "⬇ Tải bản thu về máy"));
      bSend.disabled = false;
    } finally { sending = false; }
  }
  bStop.hidden = true; bSend.hidden = true; bRe.hidden = true;
  show(backBtn(() => { cleanup(); navPage(); }), h("h1", {}, item.title), h("p", { class: "muted" }, title),
    h("div", { class: "card", style: "white-space:pre-wrap;font-size:18px;line-height:1.7" }, item.text),
    h("div", { class: "hrow" }, bStart, bStop, bRe, bSend), status, play, out);
}

/* ---------------------------------------------------------------- báo cáo cả đài */
const normName = n => String(n || "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
const passedOf = p => (p === true || String(p).toLowerCase() === "true") ? true : (p === false || String(p).toLowerCase() === "false") ? false : null;
const BUG_KIND = "Báo lỗi";
function parseDetail(d) { try { const x = typeof d === "string" ? JSON.parse(d) : d; return Array.isArray(x) ? x : []; } catch (e) { return []; } }
function summarize(records, year, quarter) {
  const months = [1, 2, 3].map(i => (quarter - 1) * 3 + i), by = new Map();
  const get = n => { const k = normName(n); if (!by.has(k)) by.set(k, { name: String(n).replace(/\s+/g, " ").trim(), recs: [] }); return by.get(k); };
  (D.roster || []).forEach(n => { if (normName(n)) get(n); });
  records.forEach(r => {
    if (!r.name || !r.time || r.kind === BUG_KIND) return; const y = +String(r.time).slice(0, 4), m = +String(r.time).slice(5, 7);
    const u = get(r.name); if (y === year && Math.ceil(m / 3) === quarter) u.recs.push({ ...r, m, passed: passedOf(r.passed), correct: +r.correct || 0, total: +r.total || 0 });
  });
  const rows = [];
  for (const u of by.values()) {
    const rv = {}; months.forEach(m => rv[m] = u.recs.filter(r => r.kind === REVIEW_KIND && r.m === m).length);
    const dueM = months.filter(m => reviewDue(year, m)), reviewsOk = dueM.filter(m => rv[m] >= SCH.monthly_required).length;
    const tests = u.recs.filter(r => r.kind === TEST_KIND).sort((a, b) => String(a.time).localeCompare(String(b.time))), test = tests[0] || null;
    const navs = u.recs.filter(r => r.kind === "Thu âm NAV"), graded = navs.filter(r => r.total === 100).sort((a, b) => String(a.time).localeCompare(String(b.time))), nav = graded[graded.length - 1] || null;
    const navSub = navs.some(r => r.total !== 100), navOk = nav && nav.correct >= SCH.nav_pass_percent;
    let verdict;
    if (!test) verdict = "Chưa làm kiểm tra"; else if (!test.passed) verdict = "Chưa đạt kiểm tra";
    else if (SCH.nav_required && !nav) verdict = navSub ? "Chờ chấm MSI" : "Chưa thu âm MSI";
    else if (SCH.nav_required && !navOk) verdict = "Chưa đạt MSI"; else verdict = "Đạt";
    const passedTitles = new Set(u.recs.filter(r => r.passed === true).map(r => r.title));
    const need = [...new Set(u.recs.filter(r => r.passed === false && ![REVIEW_KIND, TEST_KIND, "Thu âm NAV"].includes(r.kind) && !passedTitles.has(r.title)).map(r => r.title))];
    rows.push({ name: u.name, rv, reviewsOk, months: dueM.length, testPct: test && test.total ? Math.round(100 * test.correct / test.total) : null,
      testPassed: test ? !!test.passed : null, navScore: nav ? nav.correct : null, verdict, need, detail: test ? parseDetail(test.detail) : [] });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return rows;
}
function summaryTable(rows, quarter) {
  const months = [1, 2, 3].map(i => (quarter - 1) * 3 + i);
  return { head: ["Khai thác viên", ...months.map(m => `Ôn tập T${m}`), "Số tháng đã ôn", "Kiểm tra quý (%)", "Kết quả kiểm tra", "Điểm MSI", "Kết luận", "Bài luyện chưa đạt"],
    body: rows.map(r => [r.name, ...months.map(m => r.rv[m]), `${months.filter(m => r.rv[m] > 0).length}/3`, r.testPct == null ? "" : r.testPct, r.testPassed == null ? "" : r.testPassed ? "Đạt" : "Chưa đạt",
      r.navScore == null ? "" : r.navScore, r.verdict, r.need.join("; ")]) };
}
const csvCell = v => { v = String(v); return /[",\n]/.test(v) || /^[=+\-@]/.test(v) ? '"' + (/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""') + '"' : v; };
function downloadText(name, text, type) { const a = h("a", { href: URL.createObjectURL(new Blob(["﻿" + text], { type })), download: name }); document.body.append(a); a.click(); a.remove(); }
async function fetchResults(key) { const j = await apiGet({ action: "results", key }); if (!j.ok) throw new Error(errText(j)); return j.records; }
function reportPage() {
  const key = () => adminKey() || store.get("me_viewkey", "");
  if (!CFG.APPS_SCRIPT_URL) return show(backBtn(home), h("h1", {}, "Báo cáo cả đài"), h("p", {}, "Chưa nối Google Drive."));
  if (!key()) {
    const inp = h("input", { type: "text", placeholder: "Mã xem báo cáo do người phụ trách cấp", autocomplete: "off" });
    const go = () => { store.set("me_viewkey", inp.value.trim()); reportPage(); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
    return show(backBtn(home), h("h1", {}, "Báo cáo cả đài"), h("div", { class: "card nameBox" }, h("p", {}, "Nhập mã xem báo cáo (chỉ nhập một lần trên thiết bị này)."), inp, h("div", { class: "hrow" }, btn("Xem báo cáo", "primary", go))));
  }
  const d = today(), yr = h("select", {}, [d.getFullYear() - 1, d.getFullYear(), d.getFullYear() + 1].map(y => h("option", { value: y, selected: y === d.getFullYear() ? "selected" : false }, y)));
  const qs = h("select", {}, [1, 2, 3, 4].map(q => h("option", { value: q, selected: q === Math.floor(d.getMonth() / 3) + 1 ? "selected" : false }, "Quý " + ROMAN[q])));
  const holder = h("div", {}, h("p", { class: "muted" }, "Đang tải…")); let recs = [], rows = [];
  const paint = () => {
    const q = +qs.value, y = +yr.value; rows = summarize(recs, y, q); const t = summaryTable(rows, q);
    holder.replaceChildren(h("table", { class: "t rep" }, h("tr", {}, t.head.map(x => h("th", {}, x))), t.body.map(r => h("tr", {}, r.map((c, i) =>
      h("td", { class: i === t.head.length - 2 ? (c === "Đạt" ? "pass" : "fail") : "" }, String(c)))))), rows.length ? "" : h("p", {}, "Chưa có dữ liệu."));
  };
  const load = async () => { holder.replaceChildren(h("p", { class: "muted" }, "Đang tải…")); try { recs = await fetchResults(key()); paint(); }
    catch (e) { if (String(e.message).startsWith("Sai")) { store.set("me_viewkey", ""); } holder.replaceChildren(banner(false, "Không xem được", e.message), btn("Nhập lại mã", "", reportPage)); } };
  qs.onchange = yr.onchange = paint;
  show(backBtn(home), h("h1", {}, "Báo cáo cả đài"), h("p", { class: "muted" }, "Gộp ôn tập tháng, kiểm tra quý và điểm MSI (do người phụ trách chấm riêng)."),
    h("div", { class: "hrow" }, yr, qs, btn("⟳ Tải lại", "", load), btn("⬇ Xuất CSV (Excel)", "", () => { const q = +qs.value, t = summaryTable(rows, q);
      downloadText(`baocao_${yr.value}_Q${q}.csv`, [t.head, ...t.body].map(r => r.map(csvCell).join(",")).join("\r\n"), "text/csv"); }), btn("🖨 In / Lưu PDF", "", () => window.print())), holder);
  load();
}

/* ---------------------------------------------------------------- quản trị */
function slug(t) { return String(t).replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "muc"; }
async function saveSection(section, value) {
  const j = await apiPost({ action: "save_content", key: adminKey(), section, value });
  if (!j.ok) throw new Error(errText(j));
  const live = store.get(LIVE_KEY, { updated: "", content: {} }); live.content = live.content || {}; live.content[section] = value; live.content._updated = j.updated; live.updated = j.updated;
  store.set(LIVE_KEY, live); applyContent(live.content); paintSync();
  return j;
}
function adminLogin() {
  const inp = h("input", { type: "password", placeholder: "Mật khẩu quản trị", autocomplete: "current-password" }), msg = h("p", { class: "fail" });
  const go = async () => {
    if (!CFG.APPS_SCRIPT_URL) return msg.textContent = "Chưa nối Google Drive (APPS_SCRIPT_URL).";
    msg.textContent = "Đang kiểm tra…";
    try { await fetchResults(inp.value); ss.set("me_admin", inp.value); adminPage(); } catch (e) { msg.textContent = e.message; }
  };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  show(backBtn(home), h("h1", {}, "Quản trị"), h("div", { class: "card nameBox" }, h("p", {}, "Dành cho người phụ trách. Mật khẩu đặt trong Code.gs (biến ADMIN_KEY)."), inp, h("div", { class: "hrow" }, btn("Đăng nhập", "primary", go)), msg));
  inp.focus();
}
function adminPage() {
  if (!adminKey()) return adminLogin();
  const t = (ic, title, d, fn) => h("button", { class: "card tile", onclick: fn }, h("div", { class: "ic" }, h("i", { class: "bi " + ic })), h("b", {}, title), h("span", { class: "muted" }, d));
  show(backBtn(home), h("h1", {}, "Quản trị"), h("p", { class: "muted" }, "Sửa xong bấm Lưu: nội dung lên Google Drive và các máy khai thác viên tự nhận bản mới lần mở web tới, không cần upload GitHub."),
    h("div", { class: "grid" },
      t("bi-bar-chart-line", "Báo cáo quý", "Ôn tập, kiểm tra, MSI; xuất CSV, in.", reportPage),
      t("bi-bug", "Báo lỗi từ khai thác viên", "Xem các báo lỗi, góp ý đã gửi về.", adminBugs),
      t("bi-mic", "Chấm bản thu MSI", "Nghe bản thu, cho điểm, ghi nhận xét.", adminNav),
      t("bi-calendar-event", "Lịch kiểm tra", "Ngày mở/đóng, số lần ôn tập, điểm đạt MSI.", editSchedule),
      t("bi-arrow-repeat", "Bài ôn tập tháng", "Thêm/sửa các bài ôn ngắn.", () => editPacks()),
      t("bi-ui-checks", "Đề kiểm tra quý", "Đề tự chấm cho Quý I–IV.", () => editTests()),
      t("bi-link-45deg", "Bộ thuật ngữ SMCP", "Bộ nối từ và câu đặt từ.", () => editTermsets()),
      t("bi-chat-dots", "Tiếng Anh giao tiếp", "Chủ đề, từ vựng, mẫu câu, hội thoại.", () => editDaily()),
      t("bi-file-text", "Bản tin MSI", "Nội dung bản tin để khai thác viên đọc.", () => editNav()),
      t("bi-easel", "Thuyết trình", "Thêm/sửa slide.", () => editSlides()),
      t("bi-people", "Danh sách khai thác viên", "Để báo cáo hiện cả người chưa làm bài.", editRoster),
      t("bi-braces", "Nghe cấp cứu (nâng cao)", "Sửa trực tiếp dữ liệu JSON.", () => editRaw("distress", "Nghe cấp cứu")),
      t("bi-alphabet-uppercase", "Đánh vần (nâng cao)", "Sửa trực tiếp dữ liệu JSON.", () => editRaw("spelling", "Đánh vần")),
      t("bi-headset", "Hội thoại tàu – bờ (nâng cao)", "Sửa trực tiếp dữ liệu JSON.", () => editRaw("scenarios", "Hội thoại tàu – bờ"))),
    h("div", { class: "hrow" }, btn("Đăng xuất", "", () => { ss.set("me_admin", ""); home(); })));
}

/* bộ dựng ô nhập từ lược đồ */
function buildFields(schema, form) {
  const root = h("div"), get = {};
  schema.forEach(f => {
    let el, v = form[f.key];
    if (f.type === "text") { el = h("textarea", { rows: f.rows || 6 }, v || ""); get[f.key] = () => el.value; }
    else if (f.type === "lines") { el = h("textarea", { rows: f.rows || 5 }, (v || []).join("\n")); get[f.key] = () => el.value.split("\n").map(x => x.trim()).filter(Boolean); }
    else if (f.type === "rows") { el = h("textarea", { rows: f.rows || 8 }, (v || []).map(r => r.join(" | ")).join("\n")); get[f.key] = () => el.value.split("\n").filter(x => x.trim()).map(l => l.split("|").map(c => c.trim())); }
    else if (f.type === "num") { el = h("input", { type: "number", value: v == null ? "" : v }); get[f.key] = () => Number(el.value); }
    else if (f.type === "select") { el = h("select", {}, f.choices.map(c => h("option", { value: c[0] }, c[1]))); el.value = v == null ? f.choices[0][0] : String(v); get[f.key] = () => el.value; }
    else if (f.type === "check") { el = h("input", { type: "checkbox" }); el.checked = !!v; get[f.key] = () => el.checked; }
    else { el = h("input", { type: "text", value: v == null ? "" : v }); get[f.key] = () => el.value.trim(); }
    root.append(h("div", { class: "ff" }, h("label", {}, f.label), el, f.help ? h("small", { class: "muted" }, f.help) : ""));
  });
  return { root, values: () => Object.fromEntries(Object.entries(get).map(([k, fn]) => [k, fn()])) };
}
function listEditor(o) {
  let items = JSON.parse(JSON.stringify(o.get())), cur = items.length ? 0 : -1, fb = null, isNew = false;
  const sel = h("select", {}), box = h("div"), msg = h("p", { class: "muted" });
  const drawList = () => { sel.replaceChildren(...items.map((it, i) => h("option", { value: i }, o.label(it, i)))); if (cur >= 0) sel.value = cur; };
  const drawForm = () => { box.replaceChildren(); fb = null; if (cur < 0) return box.append(h("p", { class: "muted" }, "Chưa có mục nào. Bấm “+ Thêm”.")); fb = buildFields(o.schema, o.toForm(items[cur]));
    box.append(h("div", { class: "card" }, fb.root, h("div", { class: "hrow" }, btn("💾 Lưu", "primary", save)))); };
  async function persist(note) { msg.className = "muted"; msg.textContent = "Đang lưu…"; try { const j = await saveSection(o.section, o.pack(items)); msg.className = "pass"; msg.textContent = `✔ ${note || "Đã lưu"} lúc ${j.updated}`; return true; }
    catch (e) { msg.className = "fail"; msg.textContent = "✘ " + e.message; return false; } }
  async function save() {
    const it = o.fromForm(fb.values(), items[cur]), errs = o.check ? o.check(it, items) : [];
    if (errs.length) { msg.className = "fail"; msg.textContent = "✘ " + errs.join(" "); return; }
    const old = items[cur]; items[cur] = it; if (!(await persist())) items[cur] = old; drawList(); isNew = false;
  }
  sel.onchange = () => { cur = +sel.value; drawForm(); };
  const add = () => { items.push(o.blank(items)); cur = items.length - 1; isNew = true; drawList(); drawForm(); msg.textContent = "Nhập nội dung rồi bấm Lưu."; };
  const del = async () => { if (cur < 0 || !confirm("Xóa mục này?")) return; const removed = items.splice(cur, 1); if (!(await persist("Đã xóa")) ) items.splice(cur, 0, ...removed); cur = Math.min(cur, items.length - 1); drawList(); drawForm(); };
  const move = async d => { const j = cur + d; if (cur < 0 || j < 0 || j >= items.length) return; [items[cur], items[j]] = [items[j], items[cur]]; cur = j; await persist("Đã đổi thứ tự"); drawList(); };
  drawList(); drawForm();
  show(backBtn(adminPage), h("h1", {}, o.title), h("p", { class: "muted" }, o.intro || ""), h("div", { class: "hrow" }, sel),
    h("div", { class: "hrow" }, btn("+ Thêm", "primary", add), btn("Xóa", "", del), btn("↑", "", () => move(-1)), btn("↓", "", () => move(1))), msg, box);
}
const nextId = (items, p) => { let n = 1; const ids = new Set(items.map(i => i.id)); while (ids.has(p + String(n).padStart(2, "0"))) n++; return p + String(n).padStart(2, "0"); };

/* kiểm tra tham chiếu của bài ôn/đề */
const PART_HELP = "Mỗi dòng một phần bài:  loại | mã | số câu (bỏ trống = lấy hết).  loại: lesson (nghe cấp cứu, mã vd rescue_02), spelling (bộ đánh vần: so, ten, bai8), match (nối từ), cloze (đặt từ vào câu); match/cloze dùng mã bộ từ như bai11, d_phone.";
function checkParts(parts) {
  const errs = [], les = new Set(D.distress.lessons.map(x => x.id)), sp = new Set(D.spelling.sets.map(x => x.id)), sets = Object.fromEntries(D.sets.map(s => [s.id, s]));
  if (!parts.length) errs.push("Cần ít nhất một phần bài.");
  parts.forEach(p => {
    if (p.type === "lesson" && !les.has(p.id)) errs.push(`Không có bài nghe “${p.id}”.`);
    else if (p.type === "spelling" && !sp.has(p.set)) errs.push(`Không có bộ đánh vần “${p.set}”.`);
    else if ((p.type === "match" || p.type === "cloze") && !sets[p.set]) errs.push(`Không có bộ từ “${p.set}”.`);
    else if (p.type === "cloze" && sets[p.set] && !(sets[p.set].sentences || []).length) errs.push(`Bộ “${p.set}” chưa có câu để đặt từ.`);
    else if (!["lesson", "spelling", "match", "cloze"].includes(p.type)) errs.push(`Loại phần không hợp lệ: ${p.type}.`);
  });
  return errs;
}
const partsToRows = ps => (ps || []).map(p => [p.type, p.id || p.set || "", p.count ? String(p.count) : ""]);
const rowsToParts = rs => rs.filter(r => r[0] && r[1]).map(r => { const p = { type: r[0].toLowerCase() }; p[p.type === "lesson" ? "id" : "set"] = r[1]; if (/^\d+$/.test(r[2] || "")) p.count = +r[2]; return p; });

function editPacks() {
  listEditor({ title: "Bài ôn tập tháng", section: "reviews", intro: "Mỗi tháng tự chọn một bài ôn theo vòng; mỗi người làm tối thiểu số lần quy định trong “Lịch kiểm tra”.",
    get: () => (D.reviews || {}).packs || [], pack: items => ({ ...(D.reviews || {}), packs: items }), label: p => p.title,
    schema: [{ key: "title", label: "Tên bài ôn" }, { key: "parts", label: "Các phần bài", type: "rows", help: PART_HELP }],
    toForm: p => ({ title: p.title, parts: partsToRows(p.parts) }), fromForm: (v, old) => ({ ...old, title: v.title, parts: rowsToParts(v.parts) }),
    check: it => (it.title ? [] : ["Cần tên bài."]).concat(checkParts(it.parts)), blank: items => ({ id: nextId(items, "on_"), title: "", parts: [] }) });
}
function editTests() {
  listEditor({ title: "Đề kiểm tra quý", section: "tests", intro: "Mỗi quý dùng đề có Quý tương ứng. Có ghi số câu thì rút ngẫu nhiên.",
    get: () => D.tests, pack: items => items, label: t => `Quý ${t.quarter} – ${t.title}`,
    schema: [{ key: "title", label: "Tên đề" }, { key: "quarter", label: "Quý", type: "select", choices: [[1, "Quý I"], [2, "Quý II"], [3, "Quý III"], [4, "Quý IV"]] },
      { key: "pass_percent", label: "Đạt khi từ (%)", type: "num" }, { key: "parts", label: "Các phần bài", type: "rows", rows: 6, help: PART_HELP }],
    toForm: t => ({ title: t.title, quarter: t.quarter, pass_percent: t.pass_percent || 80, parts: partsToRows(t.parts) }),
    fromForm: (v, old) => ({ ...old, title: v.title, quarter: +v.quarter, pass_percent: v.pass_percent || 80, parts: rowsToParts(v.parts) }),
    check: it => (it.title ? [] : ["Cần tên đề."]).concat(checkParts(it.parts)), blank: items => ({ id: nextId(items, "q"), quarter: 1, title: "", pass_percent: 80, parts: [] }) });
}
const pairsOut = (arr, a, b) => (arr || []).map(x => [x[a] || "", x[b] || ""]);
const pairsIn = (rows, a, b) => rows.filter(r => r[0]).map(r => ({ [a]: r[0], [b]: r[1] || "" }));
function editTermsets() {
  listEditor({ title: "Bộ thuật ngữ SMCP", section: "termsets", intro: "Dùng cho bài nối từ và đặt từ vào câu. Mã bộ (id) tự tạo từ tên và dùng khi gắn vào đề.",
    get: () => D.termsets, pack: items => items, label: s => `${s.title} (${s.id})`,
    schema: [{ key: "title", label: "Tên bộ" }, { key: "pass", label: "Điều kiện đạt nối từ", type: "select", choices: [["", "Theo % (mặc định 80%)"], ["all", "Phải nối đúng tất cả ngay lần đầu"]] },
      { key: "terms", label: "Thuật ngữ", type: "rows", rows: 10, help: "Mỗi dòng: English | Tiếng Việt" },
      { key: "sentence_title", label: "Tên bài đặt từ vào câu" },
      { key: "sentences", label: "Câu đặt từ", type: "rows", rows: 8, help: "Mỗi dòng: câu có ____ | từ đúng (từ đúng phải nằm trong danh sách thuật ngữ)" }],
    toForm: s => ({ title: s.title, pass: s.pass || "", terms: pairsOut(s.terms, "en", "vi"), sentence_title: s.sentence_title || "", sentences: pairsOut(s.sentences, "text", "answer") }),
    fromForm: (v, old) => { const o = { ...old, title: v.title, id: old.id || slug(v.title), terms: pairsIn(v.terms, "en", "vi"), sentence_title: v.sentence_title, sentences: pairsIn(v.sentences, "text", "answer") };
      if (v.pass) o.pass = v.pass; else delete o.pass; return o; },
    check: (it, items) => { const e = []; if (!it.title) e.push("Cần tên bộ."); if (it.terms.length < 2) e.push("Cần ít nhất 2 thuật ngữ.");
      if (items.some(x => x !== it && x.id === it.id)) e.push("Mã bộ bị trùng, hãy đổi tên bộ.");
      const en = new Set(it.terms.map(t => t.en.toLowerCase())); it.sentences.forEach(s => { if (!s.text.includes("____")) e.push(`Câu thiếu ____: ${s.text.slice(0, 30)}`); if (!en.has(s.answer.toLowerCase())) e.push(`Đáp án “${s.answer}” không có trong danh sách thuật ngữ.`); }); return e; },
    blank: () => ({ id: "", title: "", terms: [], sentences: [] }) });
}
function editDaily() {
  listEditor({ title: "Tiếng Anh giao tiếp", section: "daily", intro: "Mỗi chủ đề gồm từ vựng, mẫu câu, hội thoại và câu đặt từ.",
    get: () => D.daily, pack: items => items, label: t => t.title,
    schema: [{ key: "title", label: "Tên chủ đề (tiếng Việt)" }, { key: "title_en", label: "Tên chủ đề (tiếng Anh)" },
      { key: "terms", label: "Từ vựng", type: "rows", rows: 8, help: "English | Tiếng Việt" }, { key: "phrases", label: "Mẫu câu", type: "rows", rows: 6, help: "English | Tiếng Việt" },
      { key: "dialogue", label: "Hội thoại", type: "rows", rows: 8, help: "Người nói (A/B) | English | Tiếng Việt" }, { key: "sentences", label: "Câu đặt từ", type: "rows", rows: 6, help: "câu có ____ | từ đúng (nằm trong Từ vựng)" }],
    toForm: t => ({ title: t.title, title_en: t.title_en || "", terms: pairsOut(t.terms, "en", "vi"), phrases: pairsOut(t.phrases, "en", "vi"),
      dialogue: (t.dialogue || []).map(d => [d.speaker, d.text, d.vi || ""]), sentences: pairsOut(t.sentences, "text", "answer") }),
    fromForm: (v, old) => ({ pass_percent: 80, ...old, title: v.title, title_en: v.title_en, id: old.id || "d_" + slug(v.title), terms: pairsIn(v.terms, "en", "vi"), phrases: pairsIn(v.phrases, "en", "vi"),
      dialogue: v.dialogue.filter(r => r[1]).map(r => ({ speaker: r[0] || "A", text: r[1], vi: r[2] || "" })), sentences: pairsIn(v.sentences, "text", "answer") }),
    check: (it, items) => { const e = []; if (!it.title) e.push("Cần tên chủ đề."); if (it.terms.length < 2) e.push("Cần ít nhất 2 từ vựng.");
      if (items.some(x => x !== it && x.id === it.id)) e.push("Mã chủ đề bị trùng."); const en = new Set(it.terms.map(t => t.en.toLowerCase()));
      it.sentences.forEach(s => { if (!s.text.includes("____")) e.push(`Câu thiếu ____: ${s.text.slice(0, 30)}`); if (!en.has(s.answer.toLowerCase())) e.push(`Đáp án “${s.answer}” không có trong từ vựng.`); }); return e; },
    blank: () => ({ id: "", title: "", title_en: "", terms: [], phrases: [], dialogue: [], sentences: [], pass_percent: 80 }) });
}
function editNav() {
  listEditor({ title: "Bản tin MSI", section: "nav", intro: "Bản tin để khai thác viên đọc và thu âm. Hãy thay bản mẫu bằng bản tin MSI thật của đài.",
    get: () => (D.nav || {}).items || [], pack: items => ({ ...(D.nav || {}), items }), label: n => n.title,
    schema: [{ key: "title", label: "Tên bản tin" }, { key: "text", label: "Nội dung cần đọc", type: "text", rows: 12 }],
    toForm: n => ({ title: n.title, text: n.text }), fromForm: (v, old) => ({ ...old, title: v.title, text: v.text }),
    check: it => (it.title && it.text ? [] : ["Cần tên và nội dung."]), blank: items => ({ id: nextId(items, "nav_"), title: "", text: "" }) });
}
function editSlides() {
  const kinds = ["bullets", "table", "qa", "grid", "title", "section"].map(k => [k, k]);
  listEditor({ title: "Thuyết trình", section: "presentation", intro: "bullets = gạch đầu dòng · table = bảng · qa = hỏi/đáp · grid = lưới ký hiệu (vd bảng chữ cái) · title = slide mở đầu · section = slide chuyển phần.",
    get: () => (D.presentation || {}).slides || [], pack: items => ({ ...(D.presentation || {}), slides: items }), label: (s, i) => `${i + 1}. [${s.kind}] ${s.title || s.subtitle || ""}`,
    schema: [{ key: "kind", label: "Kiểu slide", type: "select", choices: kinds }, { key: "title", label: "Tiêu đề" }, { key: "subtitle", label: "Phụ đề (title/section)" },
      { key: "bullets", label: "Các ý (bullets), mỗi dòng một ý", type: "lines" }, { key: "columns", label: "Tên cột (table), cách nhau bằng |" },
      { key: "rows", label: "Các dòng (table/qa), ô cách nhau bằng |", type: "rows", rows: 8 }, { key: "items", label: "Các ô (grid): ký hiệu | chú thích", type: "rows", rows: 8 },
      { key: "cols", label: "Số ô mỗi hàng (grid)", type: "num" }, { key: "note", label: "Ghi chú cuối (grid)" }],
    toForm: s => ({ ...s, columns: (s.columns || []).join(" | "), cols: s.cols || 5 }),
    fromForm: (v) => { const s = { kind: v.kind, title: v.title };
      if (v.kind === "title" || v.kind === "section") s.subtitle = v.subtitle; else if (v.kind === "bullets") s.bullets = v.bullets;
      else if (v.kind === "table" || v.kind === "qa") { s.rows = v.rows; if (v.kind === "table") s.columns = v.columns.split("|").map(x => x.trim()).filter(Boolean); }
      else if (v.kind === "grid") { s.items = v.items.map(r => [r[0], r[1] || ""]); s.cols = v.cols || 5; if (v.note) s.note = v.note; } return s; },
    check: it => (it.title || it.subtitle ? [] : ["Cần tiêu đề."]), blank: () => ({ kind: "bullets", title: "", bullets: [] }) });
}
function editSchedule() {
  const s = Object.assign({}, DEFAULT_SCH, D.schedule || {}), msg = h("p", { class: "muted" });
  const fb = buildFields([
    { key: "mode", label: "Chế độ", type: "select", choices: [["schedule", "Theo lịch (mở đúng ngày)"], ["open", "Luôn mở (để thử)"], ["closed", "Đóng"]], help: "Đổi chế độ ở đây chỉ ảnh hưởng nút trên web; máy chủ dùng TEST_MODE trong Code.gs." },
    { key: "months", label: "Các tháng có kiểm tra quý", help: "Ví dụ: 3, 6, 9, 12" }, { key: "open_day", label: "Mở từ ngày", type: "num" }, { key: "close_day", label: "Đến hết ngày", type: "num" },
    { key: "monthly_required", label: "Số lần ôn tập tối thiểu mỗi tháng", type: "num" }, { key: "nav_required", label: "Báo cáo yêu cầu có điểm MSI mới kết luận Đạt", type: "check" }, { key: "nav_pass_percent", label: "Điểm đạt phần MSI (%)", type: "num" }],
    { ...s, months: s.test_months.join(", ") });
  const save = async () => {
    const v = fb.values(), ms = [...new Set(v.months.split(/[ ,]+/).filter(Boolean).map(Number))].sort((a, b) => a - b);
    if (!ms.length || ms.some(m => !(m >= 1 && m <= 12)) || !(v.open_day >= 1 && v.close_day >= v.open_day && v.close_day <= 31)) { msg.className = "fail"; return msg.textContent = "✘ Tháng nhập dạng 3, 6, 9, 12 và ngày mở phải ≤ ngày đóng."; }
    try { const j = await saveSection("schedule", { mode: v.mode, test_months: ms, open_day: v.open_day, close_day: v.close_day, monthly_required: v.monthly_required || 1, nav_required: v.nav_required, nav_pass_percent: v.nav_pass_percent || 80 });
      msg.className = "pass"; msg.textContent = `✔ Đã lưu lúc ${j.updated}. Nhớ sửa TEST_MONTHS, OPEN_DAY, CLOSE_DAY trong Code.gs cho trùng (máy chủ kiểm tra lại ngày mở).`; } catch (e) { msg.className = "fail"; msg.textContent = "✘ " + e.message; }
  };
  show(backBtn(adminPage), h("h1", {}, "Lịch kiểm tra"), h("div", { class: "card" }, fb.root, h("div", { class: "hrow" }, btn("💾 Lưu", "primary", save))), msg);
}
function editRoster() {
  const ta = h("textarea", { rows: 14 }, (D.roster || []).join("\n")), msg = h("p", { class: "muted" });
  const save = async () => { const names = ta.value.split("\n").map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean);
    try { const j = await saveSection("roster", names); msg.className = "pass"; msg.textContent = `✔ Đã lưu ${names.length} tên lúc ${j.updated}`; } catch (e) { msg.className = "fail"; msg.textContent = "✘ " + e.message; } };
  show(backBtn(adminPage), h("h1", {}, "Danh sách khai thác viên"), h("p", { class: "muted" }, "Mỗi dòng một tên (viết giống tên khai thác viên nhập khi làm bài). Báo cáo sẽ hiện cả người chưa làm bài nào."),
    h("div", { class: "card" }, ta, h("div", { class: "hrow" }, btn("💾 Lưu", "primary", save))), msg);
}
function editRaw(section, title) {
  const ta = h("textarea", { rows: 26, spellcheck: "false", style: "font-family:Consolas,monospace;font-size:13px" }, JSON.stringify(D[section], null, 1)), msg = h("p", { class: "muted" });
  const save = async () => { let v; try { v = JSON.parse(ta.value); } catch (e) { msg.className = "fail"; return msg.textContent = "✘ JSON sai cú pháp: " + e.message; }
    if (!confirm("Lưu thay đổi? Dữ liệu sai cấu trúc có thể làm hỏng bài tương ứng.")) return;
    try { const j = await saveSection(section, v); msg.className = "pass"; msg.textContent = `✔ Đã lưu lúc ${j.updated}`; } catch (e) { msg.className = "fail"; msg.textContent = "✘ " + e.message; } };
  show(backBtn(adminPage), h("h1", {}, title + " (nâng cao)"), h("p", { class: "muted" }, "Chỉ sửa khi hiểu cấu trúc JSON. Bài nghe mới cần có file âm thanh được đưa lên GitHub (thư mục audio)."),
    h("div", { class: "card" }, ta, h("div", { class: "hrow" }, btn("💾 Lưu", "primary", save))), msg);
}

/* chấm bản thu MSI */
async function adminNav() {
  show(backBtn(adminPage), h("h1", {}, "Chấm bản thu MSI"), h("p", { class: "muted" }, "Đang tải…"));
  let recs; try { recs = await fetchResults(adminKey()); } catch (e) { return show(backBtn(adminPage), h("h1", {}, "Chấm bản thu MSI"), banner(false, "Không tải được", e.message)); }
  const navs = recs.filter(r => r.kind === "Thu âm NAV"), graded = new Map();
  navs.filter(r => +r.total === 100).sort((a, b) => String(a.time).localeCompare(String(b.time))).forEach(r => graded.set(normName(r.name) + "|" + r.title, r));
  const subs = navs.filter(r => +r.total !== 100).sort((a, b) => String(b.time).localeCompare(String(a.time)));
  const passPct = (D.schedule && D.schedule.nav_pass_percent) || SCH.nav_pass_percent;
  const cards = subs.map(r => {
    const g = graded.get(normName(r.name) + "|" + r.title), file = (parseDetail(r.detail)[0] || {}).file, slot = h("div"), st = h("span", { class: "muted" }, g ? `Đã chấm: ${g.correct}/100` : "Chưa chấm");
    const score = h("input", { type: "number", min: 0, max: 100, value: g ? g.correct : "", style: "width:90px", placeholder: "Điểm" }), note = h("input", { type: "text", placeholder: "Nhận xét (không bắt buộc)" });
    const listen = async () => { slot.textContent = "Đang tải bản thu…"; try { const j = await apiGet({ action: "navaudio", key: adminKey(), file }); if (!j.ok) throw new Error(errText(j));
      const bin = atob(j.data), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      slot.replaceChildren(h("audio", { controls: true, autoplay: true, style: "width:100%", src: URL.createObjectURL(new Blob([arr], { type: j.mime })) })); } catch (e) { slot.textContent = "✘ " + e.message; } };
    const grade = async () => { const sc = Number(score.value); if (!(sc >= 0 && sc <= 100) || score.value === "") return st.textContent = "Nhập điểm 0–100.";
      try { const j = await apiPost({ action: "grade", key: adminKey(), name: r.name, title: r.title, score: sc, passed: sc >= passPct, note: note.value }); if (!j.ok) throw new Error(errText(j)); st.className = "pass"; st.textContent = `✔ Đã lưu ${sc}/100 (${sc >= passPct ? "Đạt" : "Chưa đạt"})`; }
      catch (e) { st.className = "fail"; st.textContent = "✘ " + e.message; } };
    return h("div", { class: "card", style: "margin:10px 0" }, h("b", {}, r.name), ` · ${r.time}`, h("div", { class: "muted" }, r.title), h("div", { class: "hrow" }, btn("▶ Nghe bản thu", "", listen), score, note, btn("Lưu điểm", "primary", grade)), slot, st);
  });
  show(backBtn(adminPage), h("h1", {}, "Chấm bản thu MSI"), h("p", { class: "muted" }, `Điểm đạt: từ ${passPct}/100. Điểm sẽ vào báo cáo quý ngay.`), cards.length ? cards : h("p", {}, "Chưa có bản thu nào."));
}

/* ---------------------------------------------------------------- khởi động */
/* ---- nút Báo lỗi ---- */
function bugDialog() {
  if (document.getElementById("bugBox")) return;
  const cat = h("select", {}, ["Nội dung bài sai hoặc thiếu", "Không nghe được âm thanh", "Không thu âm / không nộp được bài", "Lỗi hiển thị trên màn hình", "Góp ý khác"].map(x => h("option", { value: x }, x)));
  const msg = h("textarea", { rows: 5, maxlength: 600, placeholder: "Mô tả ngắn: bạn đang làm bài nào, thấy lỗi gì…" });
  const note = h("p", { class: "muted", style: "margin:8px 0 0;font-size:14px" }, "Hệ thống tự gửi kèm tên, trang đang mở và loại thiết bị.");
  const box = h("div", { class: "bugbox", id: "bugBox", role: "dialog", "aria-modal": "true" },
    h("div", { class: "bugcard" }, h("h2", { style: "margin-top:0" }, h("i", { class: "bi bi-bug" }), " Báo lỗi / góp ý"),
      h("div", { class: "ff" }, h("label", {}, "Loại lỗi"), cat), h("div", { class: "ff" }, h("label", {}, "Mô tả"), msg), note,
      h("div", { class: "hrow" }, btn("Gửi báo lỗi", "primary", () => {
        const text = msg.value.trim(); if (text.length < 5) { note.textContent = "Vui lòng mô tả ít nhất vài từ."; note.style.color = "var(--bad)"; return; }
        const h1 = document.querySelector("#app h1"), page = h1 ? h1.innerText.replace(/\s+/g, " ").slice(0, 80) : "Trang chủ";
        const rec = { id: uid(), time: nowStr(), name: user || "(chưa nhập tên)", kind: BUG_KIND, title: cat.value, correct: 0, total: 0, source: "web", v: D.version || "",
          detail: [{ msg: text, page, ua: navigator.userAgent.slice(0, 120), screen: `${innerWidth}x${innerHeight}` }] };
        const q = queue(); q.push(rec); store.set("me_queue", q); flush();
        box.querySelector(".bugcard").replaceChildren(h("h2", { style: "margin-top:0" }, h("i", { class: "bi bi-check-circle" }), " Đã ghi nhận"),
          h("p", {}, "Cảm ơn bạn. Báo lỗi đã được gửi về người phụ trách" + (navigator.onLine ? "." : " (sẽ tự gửi khi có mạng).")), h("div", { class: "hrow" }, btn("Đóng", "", () => box.remove())));
      }), btn("Hủy", "", () => box.remove()))));
  box.addEventListener("click", e => { if (e.target === box) box.remove(); });
  document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { box.remove(); document.removeEventListener("keydown", esc); } });
  document.body.append(box); msg.focus();
}
async function adminBugs() {
  show(backBtn(adminPage), h("h1", {}, "Báo lỗi"), h("p", { class: "muted" }, "Đang tải…"));
  try {
    const rows = (await fetchResults(adminKey())).filter(r => r.kind === BUG_KIND).sort((a, b) => String(b.time).localeCompare(String(a.time)));
    const tb = h("table", { class: "t rep" }, h("tr", {}, ["Thời gian", "Người gửi", "Loại", "Nội dung", "Trang", "Thiết bị"].map(x => h("th", {}, x))),
      rows.map(r => { const d = parseDetail(r.detail)[0] || {}; return h("tr", {}, h("td", {}, r.time), h("td", {}, r.name), h("td", {}, r.title), h("td", {}, d.msg || ""), h("td", {}, d.page || ""), h("td", { class: "muted" }, `${d.screen || ""} ${(d.ua || "").replace(/^Mozilla\/5.0 /, "").slice(0, 60)}`)); }));
    show(backBtn(adminPage), h("h1", {}, "Báo lỗi"), h("p", { class: "muted" }, `${rows.length} báo lỗi, mới nhất ở trên.`), rows.length ? tb : h("p", {}, "Chưa có báo lỗi nào."));
  } catch (e) { show(backBtn(adminPage), h("h1", {}, "Báo lỗi"), h("p", { class: "fail" }, "Không tải được: " + e.message)); }
}
document.getElementById("bugBtn").addEventListener("click", bugDialog);

if (!window.__noAutoStart) { applyCached(); user ? home() : pickName(); flush(); loadLive(); }
