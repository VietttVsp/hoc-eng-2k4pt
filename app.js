/* Tiếng Anh Hàng Hải – bản web. Dùng cùng dữ liệu (data.js) và cùng cách chấm điểm với phần mềm. */
"use strict";
const D = window.DATA, CFG = window.CONFIG || {};
const $app = document.getElementById("app");
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
let user = store.get("me_user", "");

/* ---------------------------------------------------------------- chấm bài (khớp core.py) */
function normalize(s) {
  s = String(s).toLowerCase().replace(/-/g, " ");
  s = s.replace(/[^a-z0-9 ]/g, "");
  return s.replace(/\s+/g, " ").trim();
}
function checkBlank(u, a) { return normalize(u) === normalize(a); }
function numbers(s) { const m = String(s).replace(/,/g, ".").match(/\d+(?:\.\d+)?/g); return m ? m.map(Number) : []; }
function sameValue(kind, user, answer) {
  if (kind === "multi") {
    const u = new Set(user || []), a = new Set(answer);
    return u.size === a.size && [...u].every(x => a.has(x));
  }
  user = String(user || "").trim();
  if (!user) return false;
  if (kind === "number") {
    const t = user.replace(/,/g, ".");
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return false;
    return Math.abs(Number(t) - Number(answer)) < 1e-9;
  }
  if (kind === "coord") {
    const u = numbers(user), a = numbers(answer);
    const hu = user.toLowerCase().match(/[nsew]/g) || [], ha = String(answer).toLowerCase().match(/[nsew]/g) || [];
    return u.length === a.length && u.every((x, i) => Math.abs(x - a[i]) < 1e-9) && hu[hu.length - 1] === ha[ha.length - 1];
  }
  if (kind === "code") return user.replace(/[^A-Za-z0-9]/g, "").toUpperCase() === String(answer).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (kind === "choice") return user === answer;
  return normalize(user.replace(/\//g, " ")) === normalize(String(answer).replace(/\//g, " "));
}
function gradeForm(fields, values, pass) {
  let correct = 0, severe = 0; const results = [];
  fields.forEach((f, i) => {
    const ok = sameValue(f.kind, values[i], f.answer);
    const trap = !ok && !!f.trap && sameValue(f.kind, values[i], f.trap);
    results.push({ ok, severe: trap }); correct += ok ? 1 : 0; severe += trap ? 1 : 0;
  });
  const total = fields.length, percent = total ? Math.round(100 * correct / total) : 0;
  return { results, correct, total, severe, percent, passed: percent >= pass && severe === 0 };
}
window.__grade = { normalize, checkBlank, sameValue, gradeForm };   // dùng cho kiểm thử

/* ---------------------------------------------------------------- lưu và gửi kết quả */
const queue = () => store.get("me_queue", []);
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function nowStr() { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }
function record(kind, title, correct, total, passed, detail) {
  const rec = { id: uid(), time: nowStr(), name: user, kind, title, correct, total, source: "web", v: D.version || "" };
  if (passed !== null && passed !== undefined) rec.passed = !!passed;
  if (detail && detail.length) rec.detail = detail;
  const hist = store.get("me_hist_" + user, []); hist.push(rec); store.set("me_hist_" + user, hist);
  const q = queue(); q.push(rec); store.set("me_queue", q);
  flush();
  return rec;
}
let flushing = false;
async function flush() {
  paintSync();
  if (flushing || !CFG.APPS_SCRIPT_URL) return;
  flushing = true;
  try {
    for (;;) {
      const q = queue(); if (!q.length) break;
      const rec = q[0], body = JSON.stringify({ token: CFG.TOKEN || "", record: rec });
      let sent = false;
      try {
        const r = await fetch(CFG.APPS_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body });
        const j = await r.json(); sent = !!(j && j.ok);
        if (j && !j.ok) {
          console.warn("Máy chủ từ chối:", j.error);
          if (j.error === "da-nop" || j.error === "ngoai-thoi-gian") {   // lỗi vĩnh viễn: bỏ khỏi hàng đợi, ghi lại để báo cho người dùng
            const rj = store.get("me_rejected", []); rj.push({ id: rec.id, title: rec.title, error: j.error }); store.set("me_rejected", rj);
            store.set("me_queue", queue().filter(x => x.id !== rec.id)); continue;
          }
        }
      } catch (e) {
        try { await fetch(CFG.APPS_SCRIPT_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body }); sent = true; }
        catch (e2) { sent = false; }
      }
      if (!sent) break;
      store.set("me_queue", queue().filter(x => x.id !== rec.id));
      paintSync();
    }
  } finally { flushing = false; paintSync(); }
}
function paintSync() {
  const el = document.getElementById("sync"); if (!el) return;
  const n = queue().length;
  if (!CFG.APPS_SCRIPT_URL) { el.textContent = "Chưa nối Google Drive"; el.className = "wait"; }
  else if (n) { el.textContent = `Chờ gửi ${n} kết quả`; el.className = "wait"; }
  else { el.textContent = "Kết quả đã gửi ✔"; el.className = "ok"; }
  document.getElementById("who").replaceChildren(...(user ? [h("i", { class: "bi bi-person-circle" }), " " + user] : []));
  const v = document.getElementById("ver"); if (v) v.textContent = "v" + (D.version || "?");
}
window.addEventListener("online", flush);

/* ---------------------------------------------------------------- tiện ích giao diện */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") e.className = v; else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
function show(...nodes) { $app.replaceChildren(...nodes.flat(Infinity)); window.scrollTo(0, 0); paintSync(); }
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const btn = (t, cls, fn) => h("button", { class: "btn " + (cls === "primary" ? "btn-primary" : "btn-outline-secondary"), onclick: fn }, t);
const backBtn = (fn) => h("div", { class: "back" }, h("button", { class: "btn btn-link", onclick: fn }, h("i", { class: "bi bi-arrow-left" }), "Quay lại"));
const banner = (ok, title, detail) => h("div", { class: "banner " + (ok ? "pass" : "fail") }, h("i", { class: "bi " + (ok ? "bi-check-circle-fill" : "bi-x-circle-fill"), style: "margin-right:8px" }), title, h("small", {}, detail));

let player = null;
function playAudio(file, fallbackText, rate, statusEl) {
  stopAudio();
  if (file) {
    player = new Audio("audio/" + file); player.playbackRate = rate || 1;
    player.onerror = () => speak(fallbackText, rate, statusEl);
    player.play().catch(() => speak(fallbackText, rate, statusEl));
  } else speak(fallbackText, rate, statusEl);
}
function speak(text, rate, statusEl) {
  if (text && "speechSynthesis" in window) {
    const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = (rate || 1) * 0.9; speechSynthesis.speak(u);
  } else if (statusEl) statusEl.textContent = "Chưa có file âm thanh cho bài này.";
}
function stopAudio() { if (player) { player.pause(); player = null; } if ("speechSynthesis" in window) speechSynthesis.cancel(); }
function audioBar(file, text) {
  const st = h("span", { class: "muted" });
  return h("div", { class: "hrow" },
    btn("▶ Nghe", "primary", () => playAudio(file, text, 1, st)),
    btn("🐢 Nghe chậm", "", () => playAudio(file, text, 0.75, st)),
    btn("■ Dừng", "", stopAudio), st);
}

/* ---------------------------------------------------------------- phiếu ghi tin */
function formBlock(fields, optMap) {
  const rows = [], root = h("div");
  let lastGroup = null;
  fields.forEach(f => {
    if (f.group && f.group !== lastGroup) { root.append(h("div", { class: "group" }, f.group)); lastGroup = f.group; }
    let input, get;
    const opts = f.options ? ((optMap || D.distress.options)[f.options] || []) : [];
    if (f.kind === "choice") {
      input = h("select", {}, h("option", { value: "" }, "— Chọn —"), opts.map(o => h("option", { value: o }, o)));
      get = () => input.value;
    } else if (f.kind === "multi") {
      const boxes = opts.map(o => { const c = h("input", { type: "checkbox", value: o }); return [c, h("label", {}, c, " " + o)]; });
      input = h("div", { class: "multi" }, boxes.map(b => b[1]));
      get = () => boxes.filter(b => b[0].checked).map(b => b[0].value);
    } else {
      input = h("input", { type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false",
        placeholder: f.kind === "coord" ? "vd: 09°35.75'N" : "" });
      get = () => input.value;
    }
    const mk = h("span", { class: "mk" }), ans = h("div", { class: "ans" });
    const row = h("div", { class: "field" }, h("label", {}, f.label), input, mk, ans);
    ans.style.display = "none";
    root.append(row); rows.push({ row, mk, ans, input, get, f });
  });
  return {
    root, values: () => rows.map(r => r.get()),
    mark(results) {
      rows.forEach((r, i) => {
        const g = results[i]; r.row.classList.add(g.ok ? "ok" : "bad");
        r.mk.textContent = g.ok ? "✔" : "✘"; r.mk.style.color = g.ok ? "var(--ok)" : "var(--bad)";
        if (!g.ok) {
          const a = Array.isArray(r.f.answer) ? r.f.answer.join(", ") : r.f.answer;
          r.ans.style.display = ""; r.ans.textContent = (g.severe ? "LỖI NẶNG – bạn ghi giá trị cũ trước “Correction”. " : "") + "Đáp án: " + a;
          if (g.severe) r.ans.classList.add("sev");
        }
        r.input.querySelectorAll ? r.input.querySelectorAll("input").forEach(x => x.disabled = true) : 0;
        if (r.input.tagName) r.input.disabled = true;
      });
    },
  };
}


/* ---------------------------------------------------------------- ôn tập tháng & kiểm tra quý */
const SCH = Object.assign({ test_months: [3, 6, 9, 12], open_day: 1, close_day: 10, mode: "schedule", monthly_required: 0, review_from: "2027-01" }, D.schedule || {});
const ROMAN = { 1: "I", 2: "II", 3: "III", 4: "IV" };
const REVIEW_KIND = "Ôn tập tháng", TEST_KIND = "Kiểm tra quý";
const today = () => window.__today ? new Date(window.__today + "T12:00:00") : new Date();
function testWindow(d) {
  const q = Math.floor(d.getMonth() / 3) + 1, m = d.getMonth() + 1, day = d.getDate();
  const inWin = SCH.test_months.includes(m) && day >= SCH.open_day && day <= SCH.close_day;
  const open = SCH.mode === "open" ? true : SCH.mode === "closed" ? false : inWin;
  let next = null;
  for (let i = 0; i < 430 && !next; i++) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    if (SCH.test_months.includes(x.getMonth() + 1) && x.getDate() === SCH.open_day) next = x;
  }
  return { open, quarter: q, year: d.getFullYear(), closeDay: SCH.close_day, month: m, next };
}
const reviewDue = (y, m) => `${y}-${String(m).padStart(2, "0")}` >= (SCH.review_from || "0000-00") && (SCH.monthly_required || 0) > 0 && !(SCH.test_months || []).includes(m);   // mặc định: ôn tập không bắt buộc
const isQuarterEnd = d => (SCH.test_months || []).includes(d.getMonth() + 1);
const fmtDM = (day, m) => `${String(day).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
function currentReview(d) {
  const packs = (D.reviews || {}).packs || []; if (!packs.length) return null;
  const pid = ((D.reviews || {}).schedule || {})[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`];
  return packs.find(p => p.id === pid) || packs[d.getMonth() % packs.length];
}
const testTitle = (t, y) => `${y} Quý ${ROMAN[t.quarter]} – ${t.title}`;
const myHist = () => store.get("me_hist_" + user, []);
const reviewsThisMonth = d => myHist().filter(r => r.kind === REVIEW_KIND && r.time.startsWith(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`)).length;
const testTaken = title => myHist().find(r => r.kind === TEST_KIND && r.title === title) || store.get("me_rejected", []).find(r => r.title === title && r.error === "da-nop");
function sample(arr, n) { return n && n > 0 && n < arr.length ? shuffle(arr).slice(0, n) : arr.slice(); }
function buildQuiz(defn) {
  const opts = JSON.parse(JSON.stringify(D.distress.options || {})), parts = [];
  (defn.parts || []).forEach((p, n) => {
    if (p.type === "lesson") {
      const l = D.distress.lessons.find(x => x.id === p.id); if (!l) return;
      parts.push({ title: l.title, strict: false, groups: [{ title: "", audio: l.audio, spoken: null, fields: l.fields }] });
    } else if (p.type === "spelling") {
      const st = D.spelling.sets.find(x => x.id === p.set); if (!st) return;
      parts.push({ title: "Đánh vần – " + st.title, strict: false, groups: sample(st.items, p.count).map((it, i) => ({ title: `Câu ${i + 1}`, audio: "spell_" + it.id + ".mp3", spoken: it.spoken, fields: it.fields })) });
    } else if (p.type === "match") {
      const s = setById(p.set); if (!s) return; const name = "_m" + n;
      opts[name] = shuffle(s.terms.map(x => x.vi));
      parts.push({ title: "Nối thuật ngữ – " + s.title, strict: s.pass === "all" && !p.count, groups: [{ title: "", audio: null, spoken: null,
        fields: sample(s.terms, p.count).map(x => ({ label: x.en, kind: "choice", answer: x.vi, options: name })) }] });
    } else if (p.type === "cloze") {
      const s = setById(p.set); if (!s || !s.sentences || !s.sentences.length) return; const name = "_c" + n;
      opts[name] = shuffle(s.terms.map(x => x.en));
      parts.push({ title: "Đặt từ vào câu – " + s.title, strict: false, groups: [{ title: "", audio: null, spoken: null,
        fields: sample(s.sentences, p.count).map(x => ({ label: x.text, kind: "choice", answer: x.answer, options: name })) }] });
    }
  });
  return { title: defn.title, pass: defn.pass_percent || 80, options: opts, parts };
}
const partFields = p => p.groups.flatMap(g => g.fields);
function gradeQuiz(q, values) {
  let correct = 0, total = 0, severe = 0, strictFail = false; const parts = [];
  q.parts.forEach((p, i) => {
    const g = gradeForm(partFields(p), values[i], 100);
    parts.push({ title: p.title, correct: g.correct, total: g.total, results: g.results });
    correct += g.correct; total += g.total; severe += g.severe;
    if (p.strict && g.correct !== g.total) strictFail = true;
  });
  const percent = total ? Math.round(100 * correct / total) : 0;
  return { parts, correct, total, severe, percent, passed: percent >= q.pass && severe === 0 && !strictFail,
    detail: parts.map(p => ({ title: p.title, correct: p.correct, total: p.total })) };
}
window.__quiz = { buildQuiz, gradeQuiz, testWindow, partFields };

const mm = d => String(d.getMonth() + 1).padStart(2, "0");
function reviewPage() {
  stopAudio();
  const d = today(), pack = currentReview(d), n = reviewsThisMonth(d), need = SCH.monthly_required, due = reviewDue(d.getFullYear(), d.getMonth() + 1);
  const parts = pack ? (pack.parts || []).map(p => p.type === "match" ? "nối từ" : p.type === "cloze" ? "điền từ vào câu" : p.type === "lesson" ? "nghe điền từ" : "").filter((x, i, a) => x && a.indexOf(x) === i) : [];
  show(backBtn(home), h("h1", {}, "Ôn tập"),
    h("p", { class: "muted" }, need > 0 ? `Mỗi tháng làm tối thiểu ${need} lần. Có thể làm lại nhiều lần, hệ thống ghi nhận mọi lần làm.` : "Ôn tập không bắt buộc. Bạn có thể vào ôn bất cứ lúc nào và làm lại nhiều lần; hệ thống ghi nhận mọi lần làm."),
    h("div", { class: "card" }, h("h2", {}, `Bài ôn tập tháng ${mm(d)}/${d.getFullYear()}`),
      pack ? [h("p", {}, pack.title, h("br"), h("span", { class: "muted" }, `Gồm: ${parts.join(", ")} · đạt từ ${pack.pass_percent || 80}%`)),
        h("p", {}, due ? `Tháng này bạn đã làm ${n} lần (${n >= need ? "đủ yêu cầu ✔" : "chưa đủ yêu cầu"}).` : `Tháng này bạn đã ôn ${n} lần.`),
        h("div", { class: "hrow" }, btn("Bắt đầu ôn tập", "primary", () => runQuiz(REVIEW_KIND, `${mm(d)}/${d.getFullYear()} – Ôn tập: ${pack.title}`, pack)))]
        : h("p", { class: "muted" }, "Chưa có bài ôn tập.")));
}
function testPage() {
  stopAudio();
  const d = today(), win = testWindow(d), test = D.tests.find(t => t.quarter === win.quarter);
  const tc = h("div", { class: "card" }, h("h2", {}, `Kiểm tra Quý ${ROMAN[win.quarter]}/${d.getFullYear()}`));
  if (!test) tc.append(h("p", { class: "muted" }, "Chưa có đề kiểm tra cho quý này."));
  else {
    const title = testTitle(test, d.getFullYear()), done = testTaken(title);
    tc.append(h("p", { class: "muted" }, test.title));
    if (done) tc.append(h("p", {}, done.error ? "Hệ thống ghi nhận bạn đã nộp bài kiểm tra này trước đó." :
      `Bạn đã nộp lúc ${done.time}: ${done.total ? Math.round(100 * done.correct / done.total) : 0}% – ${done.passed ? "ĐẠT" : "CHƯA ĐẠT"}.`));
    else if (win.open) tc.append(h("p", {}, `ĐANG MỞ${SCH.mode === "schedule" ? " đến hết ngày " + fmtDM(win.closeDay, win.month) : ""}. Chỉ được làm một lần, đạt từ ${test.pass_percent || 80}%.`),
      h("div", { class: "hrow" }, btn("Bắt đầu kiểm tra", "primary", () => { if (confirm("Bài kiểm tra chỉ được làm một lần. Bắt đầu ngay?")) runQuiz(TEST_KIND, title, test); })));
    else tc.append(h("p", {}, `Chưa đến ngày mở. Lần mở tới: ${win.next ? win.next.toLocaleDateString("vi-VN") : "—"}.`));
  }
  show(backBtn(home), h("h1", {}, "Kiểm tra quý"),
    h("p", { class: "muted" }, `Mở từ ngày ${SCH.open_day} đến hết ngày ${SCH.close_day} của tháng ${SCH.test_months.join(", ")}. Mỗi người làm một lần.`), tc);
}
const quizHome = reviewPage;
function runQuiz(kind, title, defn) {
  const q = buildQuiz(defn); let done = false; const forms = [], out = h("div"), body = [];
  q.parts.forEach(p => {
    body.push(h("h2", {}, p.title));
    p.groups.forEach(g => {
      const fb = formBlock(g.fields, q.options); forms.push(fb);
      body.push(h("div", { class: "card", style: "margin:10px 0" }, g.title ? h("b", {}, g.title) : "", g.audio ? audioBar(g.audio, g.spoken) : "", fb.root));
    });
  });
  const main = btn("Nộp bài và chấm điểm", "primary", () => {
    if (done) return home();
    stopAudio(); let i = 0; const values = [];
    q.parts.forEach(p => { let v = []; p.groups.forEach(() => { v = v.concat(forms[i++].values()); }); values.push(v); });
    const g = gradeQuiz(q, values); i = 0;
    q.parts.forEach((p, pi) => { let k = 0; p.groups.forEach(gr => { const n = gr.fields.length; forms[i++].mark(g.parts[pi].results.slice(k, k + n)); k += n; }); });
    out.replaceChildren(banner(g.passed, g.passed ? "ĐẠT" : "CHƯA ĐẠT", `${g.correct}/${g.total} (${g.percent}%)` + (g.severe ? ` · ${g.severe} lỗi nặng` : "") +
      (g.passed ? "" : ` · cần ≥ ${q.pass}%`)), h("ul", {}, g.parts.map(p => h("li", {}, `${p.title}: ${p.correct}/${p.total}`))));
    record(kind, title, g.correct, g.total, g.passed, g.detail); done = true; main.textContent = "Về danh sách"; window.scrollTo(0, 0);
  });
  show(backBtn(() => { if (!done && !confirm("Thoát bài đang làm?")) return; quizHome(); }), h("h1", {}, title), out, body, h("div", { class: "hrow" }, main));
}

/* ---------------------------------------------------------------- màn hình chính */
function pickName() {
  const inp = h("input", { type: "text", placeholder: "Nhập họ và tên của bạn", autocomplete: "name", maxlength: "60" });
  const go = () => {
    const n = inp.value.replace(/\s+/g, " ").trim();
    if (n.length < 2) return alert("Hãy nhập họ và tên của bạn.");
    user = n; store.set("me_user", user); home();
  };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  show(h("div", { class: "card nameBox" }, h("h1", {}, "Xin chào 👋"),
    h("p", { class: "muted" }, "Nhập họ và tên của bạn để làm bài (viết giống nhau ở mọi lần làm để kết quả được gộp chung). Kết quả sẽ được gửi về cho người phụ trách."),
    inp, h("div", { class: "hrow" }, btn("Bắt đầu", "primary", go))));
  inp.focus();
}
function reminderText() {
  const d = today(), win = testWindow(d), pack = currentReview(d), t = D.tests.find(x => x.quarter === win.quarter), a = [];
  if (pack && reviewDue(d.getFullYear(), d.getMonth() + 1) && reviewsThisMonth(d) < SCH.monthly_required) a.push("Tháng này bạn chưa làm bài ôn tập.");
  if (t && win.open && !testTaken(testTitle(t, d.getFullYear()))) a.push("📣 Đang mở kiểm tra quý!");
  if (isQuarterEnd(d) && win.open && !a.length) a.push(`Tháng cuối quý: làm kiểm tra quý và thu âm bản tin MSI (ngày ${SCH.open_day}–${SCH.close_day}).`);
  return a.length ? a.join(" ") : `Ôn tập tự do mỗi tháng. Kiểm tra quý và thu âm MSI mở ngày ${SCH.open_day}–${SCH.close_day} của tháng ${SCH.test_months.join(", ")}.`;
}
const SHOW_PROGRAM = false;   // đặt true để hiện lại các ô học liệu (nghe cấp cứu, đánh vần, ...)
function home() {
  stopAudio();
  const tile = (ic, t, d, fn) => h("button", { class: "card tile", onclick: fn }, h("div", { class: "ic" }, h("i", { class: "bi " + ic })), h("b", {}, t), h("span", { class: "muted" }, d));
  const rem = reminderText(), d0 = today(), win = testWindow(d0), tOpen = win.open && D.tests.some(t => t.quarter === win.quarter);
  const program = (SHOW_PROGRAM || window.__showProgram === true) ? h("div", { class: "grid" },
      tile("bi-life-preserver", "Nghe cấp cứu", "Quý III · Nghe tin Mayday/Pan-Pan, điền phiếu ghi tin (có Correction).", lessonList),
      tile("bi-alphabet-uppercase", "Đánh vần", "Quý IV · Nghe phiên âm, ghi tên tàu, hô hiệu, MMSI, tọa độ.", spellList),
      tile("bi-link-45deg", "Nối thuật ngữ SMCP", "Quý II · Bài 11: nối đúng 10/10 ngay lần đầu.", () => matching("bai11")),
      tile("bi-input-cursor-text", "Đặt từ vào câu", "Quý II · Chọn từ SMCP hoàn chỉnh câu cấp cứu.", () => cloze("bai11")),
      tile("bi-chat-dots", "Tiếng Anh giao tiếp", "Chào hỏi, giờ giấc, điện thoại, giao ca, thời tiết, phương hướng.", dailyList),
      tile("bi-headset", "Hội thoại tàu – bờ", "Nghe hội thoại, chép từ còn thiếu.", dictList),
      tile("bi-easel", "Thuyết trình", "Slide đào tạo thuật ngữ, phiên âm, tin cấp cứu.", presentPage),
      tile("bi-file-earmark-word", "Đề kiểm tra (Word)", "Tải đề theo quý để làm trong buổi đào tạo.", examsPage),
      tile("bi-clipboard-data", "Kết quả của tôi", "Xem các lần làm bài đã lưu.", myResults))
    : h("p", { class: "muted", style: "margin:6px 0 0" }, "Nội dung chương trình đào tạo sẽ được cập nhật tại đây.");
  show(h("section", { class: "stage" },
      h("p", { class: "eyebrow" }, `Xin chào, ${user}`),
      h("h1", {}, "Đào tạo", h("br"), "Khai thác viên PTR"),
      h("p", { class: "lead" }, "Ôn luyện SMCP về sự cố, cấp cứu và tai nạn trên biển · Đài TTDH Phan Thiết"),
      h("div", { class: "alert-line" }, h("i", { class: "bi bi-bell" }), rem),
      h("div", { class: "cta" }, btn("Ôn tập", "primary", reviewPage), btn(tOpen ? "Kiểm tra quý · đang mở" : "Kiểm tra quý", tOpen ? "primary" : "", testPage), btn("Thu âm bản tin MSI", tOpen ? "primary" : "", navPage)),
      h("a", { class: "scrollhint", href: "#prog", title: "Xem thêm", onclick: e => { e.preventDefault(); const t = document.getElementById("prog"); if (t) t.scrollIntoView({ behavior: "smooth" }); } }, h("i", { class: "bi bi-chevron-double-down" }))),
    h("div", { class: "sec", id: "prog" }, "Chương trình đào tạo"), program,
    h("div", { class: "hrow", style: "justify-content:space-between;margin-top:26px" }, h("span", { class: "hrow", style: "margin:0" }, btn("Đổi tên", "", () => { user = ""; store.set("me_user", ""); pickName(); }), btn("Báo cáo cả đài", "", reportPage)),
      h("a", { href: "#", class: "muted", onclick: e => { e.preventDefault(); adminPage(); } }, h("i", { class: "bi bi-gear" }), " Quản trị")));
}

/* ---------------------------------------------------------------- nghe cấp cứu */
function lessonList() {
  const pass = D.distress.pass_percent || 80;
  show(backBtn(home), h("h1", {}, "Nghe cấp cứu"),
    h("p", { class: "muted" }, `Nghe bản thu, điền phiếu. Đạt khi đúng từ ${pass}% số ô và không ghi giá trị cũ trước “Correction”.`),
    h("div", { class: "grid" }, D.distress.lessons.map(l => h("button", { class: "card tile", onclick: () => lesson(l) },
      h("b", {}, l.title), h("span", { class: "muted" }, `${l.level || ""} · ${l.fields.length} ô`)))));
}
function lesson(l) {
  const pass = D.distress.pass_percent || 80, form = formBlock(l.fields); let done = false;
  const out = h("div"), main = btn("Nộp bài và chấm điểm", "primary", () => {
    if (done) return lesson(l);
    stopAudio(); const g = gradeForm(l.fields, form.values(), pass); form.mark(g.results);
    out.replaceChildren(banner(g.passed, g.passed ? "ĐẠT" : "CHƯA ĐẠT",
      `${g.correct}/${g.total} ô đúng (${g.percent}%)` + (g.severe ? ` · ${g.severe} lỗi nặng (ghi giá trị cũ)` : "") + (g.passed ? "" : ` · cần ≥ ${pass}% và không có lỗi nặng`)));
    record("Nghe cấp cứu", l.title, g.correct, g.total, g.passed); done = true; main.textContent = "Làm lại"; window.scrollTo(0, 0);
  });
  show(backBtn(lessonList), h("h1", {}, l.title), audioBar(l.audio, null),
    h("p", { class: "muted" }, "Nếu người gọi nói “Correction”, hãy ghi giá trị MỚI sau Correction."), out, form.root, h("div", { class: "hrow" }, main));
}

/* ---------------------------------------------------------------- đánh vần */
function spellList() {
  show(backBtn(home), h("h1", {}, "Đánh vần – ghi tên tàu, hô hiệu"),
    h("div", { class: "grid" }, D.spelling.sets.map(s => h("button", { class: "card tile", onclick: () => spelling(s) },
      h("b", {}, s.title), h("span", { class: "muted" }, `${s.desc || ""} · ${s.items.length} câu`)))));
}
function spelling(set) {
  const pass = D.spelling.pass_percent || 80, items = set.items.map(it => ({ it, form: formBlock(it.fields) })); let done = false;
  const out = h("div"), main = btn("Nộp bài và chấm điểm", "primary", () => {
    if (done) return spelling(set);
    stopAudio(); const fields = [], values = [];
    items.forEach(x => { fields.push(...x.it.fields); values.push(...x.form.values()); });
    const g = gradeForm(fields, values, pass); let k = 0;
    items.forEach(x => { const n = x.it.fields.length; x.form.mark(g.results.slice(k, k + n)); k += n;
      x.form.root.append(h("div", { class: "muted" }, "Phiên âm: " + x.it.spoken)); });
    out.replaceChildren(banner(g.passed, g.passed ? "ĐẠT" : "CHƯA ĐẠT", `${g.correct}/${g.total} ô đúng (${g.percent}%)` + (g.passed ? "" : ` · cần ≥ ${pass}%`)));
    record("Đánh vần", set.title, g.correct, g.total, g.passed); done = true; main.textContent = "Làm lại bộ này"; window.scrollTo(0, 0);
  });
  show(backBtn(spellList), h("h1", {}, set.title), h("p", { class: "muted" }, "Nghe từng câu rồi ghi lại."), out,
    items.map((x, i) => h("div", { class: "card", style: "margin:10px 0" }, h("b", {}, `Câu ${i + 1}`),
      audioBar(x.it.audio_file || ("spell_" + x.it.id + ".mp3"), x.it.spoken), x.form.root)),
    h("div", { class: "hrow" }, main));
}

/* ---------------------------------------------------------------- nối từ */
function setById(id) { return D.sets.find(s => s.id === id); }
function matching(id) {
  const s = setById(id), n = s.terms.length;
  const need = s.pass === "all" ? 100 : (s.pass_percent || 80);
  let sel = null, doneN = 0, first = 0; const wrong = new Set();
  const bar = h("i"), res = h("div"), L = [], R = [];
  const lcol = h("div"), rcol = h("div");
  s.terms.forEach((t, i) => { const b = h("button", { onclick: () => pickL(i) }, t.en); L[i] = b; lcol.append(b); });
  shuffle(s.terms.map((_, i) => i)).forEach(k => { const b = h("button", { onclick: () => pickR(k) }, s.terms[k].vi); R[k] = b; rcol.append(b); });
  function pickL(i) { if (L[i].disabled) return; if (sel !== null) L[sel].classList.remove("sel"); sel = i; L[i].classList.add("sel"); }
  function pickR(k) {
    if (sel === null || R[k].disabled) return;
    const i = sel;
    if (i === k) {
      [L[i], R[k]].forEach(b => { b.className = "ok"; b.disabled = true; });
      if (!wrong.has(i)) first++;
      doneN++; sel = null; bar.style.width = (100 * doneN / n) + "%";
      if (doneN === n) finish();
    } else {
      wrong.add(i); L[i].classList.add("bad"); R[k].classList.add("bad");
      setTimeout(() => { L[i].classList.remove("bad"); R[k].classList.remove("bad"); }, 450);
    }
  }
  function finish() {
    const pct = Math.round(100 * first / n), passed = pct >= need;
    res.replaceChildren(banner(passed, passed ? "ĐẠT" : "CHƯA ĐẠT",
      `Đúng ngay lần đầu: ${first}/${n} (${pct}%)` + (passed ? "" : need === 100 ? ` · cần nối đúng ${n}/${n} ngay lần đầu` : ` · cần ≥ ${need}%`)),
      h("div", { class: "hrow" }, btn("Làm lại", "primary", () => matching(id))));
    record(s.kind || "Nối SMCP", s.title, first, n, passed);
  }
  show(backBtn(s.kind ? dailyList : home), h("h1", {}, s.title), h("p", { class: "muted" }, "Chọn từ tiếng Anh bên trái, rồi chọn nghĩa tiếng Việt tương ứng."),
    h("div", { class: "bar" }, bar), h("div", { class: "match" }, lcol, rcol), res);
}

/* ---------------------------------------------------------------- đặt từ vào câu */
function cloze(id) {
  const s = setById(id), need = s.sentence_pass_percent || 80, bank = shuffle(s.terms.map(t => t.en)); let done = false;
  const out = h("div"), items = s.sentences.map((x, i) => {
    const sel = h("select", {}, h("option", { value: "" }, "— Chọn từ —"), bank.map(w => h("option", { value: w }, w)));
    const st = h("span", { class: "st" }), pre = x.text.split("____");
    return { x, sel, st, node: h("div", { class: "card sent" }, `${i + 1}. ${pre[0]}`, sel, pre[1] || "", st) };
  });
  const main = btn("Nộp bài và chấm điểm", "primary", () => {
    if (done) return cloze(id);
    let c = 0;
    items.forEach(it => {
      const ok = it.sel.value.toLowerCase() === it.x.answer.toLowerCase(); c += ok ? 1 : 0;
      it.node.classList.add(ok ? "ok" : "bad"); it.sel.disabled = true;
      it.st.innerHTML = ok ? "<span class='pass'>✔</span>" : `<span class='fail'>✘</span> Đáp án: <b>${it.x.answer}</b>`;
    });
    const total = items.length, pct = Math.round(100 * c / total), passed = pct >= need;
    out.replaceChildren(banner(passed, passed ? "ĐẠT" : "CHƯA ĐẠT", `${c}/${total} câu đúng (${pct}%)` + (passed ? "" : ` · cần ≥ ${need}%`)));
    record("Đặt từ vào câu", s.sentence_title || (s.title + " – đặt từ vào câu"), c, total, passed);
    done = true; main.textContent = "Làm lại"; window.scrollTo(0, 0);
  });
  show(backBtn(s.kind ? dailyList : home), h("h1", {}, s.sentence_title || "Đặt từ vào câu"),
    h("p", { class: "muted" }, `Chọn từ phù hợp cho mỗi câu. Đạt khi đúng từ ${need}% số câu.`), out, items.map(i => i.node), h("div", { class: "hrow" }, main));
}

/* ---------------------------------------------------------------- tiếng Anh giao tiếp */
function dailyList() {
  show(backBtn(home), h("h1", {}, "Tiếng Anh giao tiếp hàng ngày"),
    h("div", { class: "grid" }, D.daily.map(t => h("button", { class: "card tile", onclick: () => topic(t, "terms") }, h("b", {}, t.title), h("span", { class: "muted" }, t.title_en)))));
}
function topic(t, tab) {
  const body = h("div"), tabs = h("div", { class: "tabs" });
  const tbl = rows => h("table", { class: "t" }, h("tr", {}, h("th", {}, "English"), h("th", {}, "Tiếng Việt")), rows.map(r => h("tr", {}, h("td", {}, r.en), h("td", {}, r.vi))));
  if (tab === "terms") body.append(tbl(t.terms));
  else if (tab === "phrases") body.append(tbl(t.phrases));
  else body.append(h("div", { class: "card dlg" }, t.dialogue.map((l, i) => h("p", {}, h("span", { class: "sp" }, l.speaker + ":"), l.text,
    " ", h("a", { href: "#", onclick: e => { e.preventDefault(); playAudio(`daily_${t.id}_${String(i + 1).padStart(2, "0")}.mp3`, l.text, 1); } }, "🔊"), h("br"), h("span", { class: "muted" }, l.vi)))));
  [["terms", "Từ vựng"], ["phrases", "Mẫu câu"], ["dialogue", "Hội thoại"]].forEach(([k, n]) =>
    tabs.append(h("button", { class: "btn" + (k === tab ? " on" : ""), onclick: () => topic(t, k) }, n)));
  show(backBtn(dailyList), h("h1", {}, t.title), tabs, body,
    h("div", { class: "hrow" }, btn("🔗 Nối từ", "primary", () => matching(t.id)), btn("✍ Đặt từ vào câu", "primary", () => cloze(t.id))));
}

/* ---------------------------------------------------------------- hội thoại tàu – bờ (nghe & chép) */
function dictList() {
  show(backBtn(home), h("h1", {}, "Hội thoại tàu – bờ"),
    h("div", { class: "grid" }, D.scenarios.map(s => h("button", { class: "card tile", onclick: () => dict(s) },
      h("b", {}, s.title), h("span", { class: "muted" }, `${s.title_en} · ${s.level} · ${s.dialogue.length} câu`)))));
}
function splitTurn(text, blanks) {
  const parts = []; let pos = 0; const low = text.toLowerCase();
  blanks.forEach((b, i) => { const idx = low.indexOf(b.toLowerCase(), pos); if (idx < 0) return;
    if (idx > pos) parts.push([text.slice(pos, idx), null]); parts.push([text.slice(idx, idx + b.length), i]); pos = idx + b.length; });
  if (pos < text.length) parts.push([text.slice(pos), null]); return parts;
}
function dict(sc) {
  let done = false, correct = 0, total = 0; const checks = [], out = h("div");
  const turns = sc.dialogue.map((t, i) => {
    const inputs = [], line = h("div", { class: "card", style: "margin:10px 0" });
    const who = h("b", { style: "color:" + (t.speaker === "ship" ? "#1B5FA8" : "#1E7A52") }, t.speaker.toUpperCase() + ": ");
    const txt = h("div"); txt.append(who);
    splitTurn(t.text, t.blanks || []).forEach(([s, bi]) => {
      if (bi === null) txt.append(s); else { const inp = h("input", { type: "text", style: `width:${Math.max(110, s.length * 11)}px;display:inline-block`, autocomplete: "off" }); inputs.push([inp, s]); txt.append(inp); }
    });
    const fb = h("div", { class: "muted" });
    line.append(h("div", { class: "hrow" }, btn("▶ Nghe", "", () => playAudio(`${sc.id}_${String(i + 1).padStart(2, "0")}.mp3`, t.text, 1))), txt, fb);
    checks.push(() => { const wrong = [];
      inputs.forEach(([inp, ans]) => { const ok = checkBlank(inp.value, ans); total++; correct += ok ? 1 : 0; inp.disabled = true;
        inp.style.borderColor = ok ? "var(--ok)" : "var(--bad)"; if (!ok) wrong.push(ans); });
      fb.innerHTML = (wrong.length ? `<span class='fail'>✘ Đáp án: <b>${wrong.join(" · ")}</b></span>` : "<span class='pass'>✔ Chính xác</span>") + "<br>Nghĩa: " + t.vi; });
    return line;
  });
  const main = btn("Chấm điểm", "primary", () => {
    if (done) return dict(sc); stopAudio(); checks.forEach(f => f());
    const pct = total ? Math.round(100 * correct / total) : 0;
    out.replaceChildren(banner(true, `Điểm: ${correct}/${total} (${pct}%)`, "Bài luyện thêm, không tính đạt/chưa đạt."));
    record("Nghe & chép", sc.title, correct, total, null); done = true; main.textContent = "Làm lại"; window.scrollTo(0, 0);
  });
  show(backBtn(dictList), h("h1", {}, sc.title), h("p", { class: "muted" }, "Nghe từng câu, điền từ/cụm từ còn thiếu rồi bấm Chấm điểm."), out, turns, h("div", { class: "hrow" }, main));
}

/* ---------------------------------------------------------------- kết quả của tôi */
function myResults() {
  const hist = store.get("me_hist_" + user, []).slice().reverse();
  show(backBtn(home), h("h1", {}, "Kết quả của tôi"),
    h("p", { class: "muted" }, "Danh sách này lưu trên trình duyệt của bạn; người phụ trách nhận kết quả qua Google Drive."),
    hist.length ? h("table", { class: "t" }, h("tr", {}, ["Thời gian", "Bài tập", "Nội dung", "Đúng/Tổng", "Kết quả"].map(x => h("th", {}, x))),
      hist.map(r => h("tr", {}, h("td", {}, r.time), h("td", {}, r.kind), h("td", {}, r.title), h("td", {}, `${r.correct}/${r.total}`),
        h("td", { class: r.passed === undefined ? "" : r.passed ? "pass" : "fail" }, r.passed === undefined ? "" : r.passed ? "Đạt" : "Chưa đạt")))) : h("p", {}, "Bạn chưa làm bài nào."),
    h("div", { class: "hrow" }, btn("Tải kết quả (.json)", "", () => {
      const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(hist, null, 1)], { type: "application/json" })), download: "ketqua.json" }); a.click(); }),
      btn("Gửi lại kết quả chưa gửi", "", flush)));
}

