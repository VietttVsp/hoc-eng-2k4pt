/* Hiệu ứng nền hàng hải: sóng biển, tàu chạy, sóng radio khi cuộn, gợn nước khi bấm. Bật/tắt được ở chân trang. */
(function () {
  "use strict";
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pref = (() => { try { return localStorage.getItem("me_fx"); } catch (e) { return null; } })();
  let on = pref ? pref === "on" : !reduce;
  const root = document.documentElement;
  const wave = (a, c, o) => { const d = `M0 ${60 - a} C150 ${60 - 2 * a} 250 ${60 + 2 * a} 400 ${60 - a} S650 ${60 - 2 * a} 800 ${60 - a} S1050 ${60 + 2 * a} 1200 ${60 - a}`;
    return `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 140' preserveAspectRatio='none'><path d='${d} V140 H0Z' fill='rgb(${c})' fill-opacity='${o}'/><path d='${d}' fill='none' stroke='rgb(140,200,255)' stroke-opacity='.22' stroke-width='1.2'/></svg>")`; };
  const SHIP = `<svg viewBox="0 0 230 120" width="230" height="120" aria-hidden="true">
    <g class="smoke"><circle cx="44" cy="30" r="4"/><circle cx="44" cy="30" r="5"/><circle cx="44" cy="30" r="3.5"/></g>
    <rect x="30" y="34" width="28" height="9" rx="2" fill="#1a2a3b"/><rect x="30" y="34" width="28" height="3" fill="#7b2a22"/>
    <rect x="22" y="43" width="50" height="30" rx="2" fill="#0d1b2a"/><g class="win" fill="#ffd27a"><rect x="27" y="48" width="8" height="6" rx="1"/><rect x="39" y="48" width="8" height="6" rx="1"/><rect x="51" y="48" width="8" height="6" rx="1"/><rect x="63" y="48" width="6" height="6" rx="1"/><rect x="27" y="60" width="8" height="5" rx="1" opacity=".7"/><rect x="51" y="60" width="8" height="5" rx="1" opacity=".7"/></g>
    <line x1="64" y1="43" x2="64" y2="12" stroke="#2b3f54" stroke-width="2"/><line x1="56" y1="19" x2="72" y2="19" stroke="#2b3f54" stroke-width="2"/>
    <circle cx="64" cy="11" r="2.6" fill="#ff5b4d"/><circle cx="105" cy="50" r="1.6" fill="#3ddc97"/>
    <g class="arcs" fill="none" stroke="#4fc3f7" stroke-linecap="round" stroke-width="2"><path d="M74 11 q6 6 0 12"/><path d="M80 7 q10 10 0 20"/><path d="M86 3 q14 14 0 28"/></g>
    <g><rect x="80" y="55" width="26" height="18" fill="#153a52"/><rect x="108" y="55" width="26" height="18" fill="#3b2a26"/><rect x="136" y="55" width="26" height="18" fill="#10283c"/>
    <rect x="94" y="38" width="26" height="17" fill="#2b1f1f"/><rect x="122" y="38" width="26" height="17" fill="#1d3a3a"/><rect x="150" y="55" width="22" height="18" fill="#3b2a26"/></g>
    <path d="M8 73 H196 Q216 73 208 83 L190 102 H28 Z" fill="#050c14"/><path d="M12 80 H201 L196 86 H17 Z" fill="#6b2219"/>
    <path d="M12 73 H196" stroke="#4fc3f7" stroke-opacity=".35" stroke-width="1"/></svg>`;
  const TOWER = `<svg viewBox="0 0 44 84" width="40" height="76" aria-hidden="true"><g stroke="#8fa7bd" stroke-width="2" fill="none" stroke-linejoin="round">
    <path d="M22 8 L8 80 M22 8 L36 80 M12 60 H32 M15 40 H29 M18 24 H26 M12 60 L29 40 L15 40 L32 60 M15 40 L26 24 L18 24 L29 40"/></g>
    <circle class="blink" cx="22" cy="6" r="3.5" fill="#ff5b4d"/></svg>`;
  function build() {
    if (document.getElementById("fx")) return;
    const fx = document.createElement("div"); fx.id = "fx"; fx.setAttribute("aria-hidden", "true");
    let st = ""; for (let i = 0; i < 90; i++) { const sz = Math.random() < .12 ? 3 : 2; st += `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;width:${sz}px;height:${sz}px;animation-delay:${(Math.random() * 4).toFixed(2)}s;animation-duration:${(3 + Math.random() * 4).toFixed(1)}s"></i>`; }
    fx.innerHTML = `<div class="stars">${st}</div><div class="moon"></div>
      <div class="sea"></div><div class="glint"></div>
      <div class="lay lship"><div class="sail"><div class="bob">${SHIP}</div></div></div>
      <div class="lay l1"><div class="drift d1" data-w="10|10,48,80|.55"></div></div>
      <div class="lay l2"><div class="drift d2" data-w="14|6,30,52|.7"></div></div>
      <div class="lay l3"><div class="drift d3" data-w="18|2,12,22|.9"></div></div>
      <div class="beacon">${TOWER}</div><div class="shade"></div>`;
    fx.querySelectorAll(".drift").forEach(d => { const [a, c, o] = d.dataset.w.split("|"); d.style.backgroundImage = wave(+a, c, o); });
    document.body.prepend(fx);
  }
  function setOn(v) {
    on = v; root.classList.toggle("nofx", !v); try { localStorage.setItem("me_fx", v ? "on" : "off"); } catch (e) {}
    if (v) build(); const b = document.getElementById("fxToggle"); if (b) b.textContent = v ? "Tắt hiệu ứng nền" : "Bật hiệu ứng nền";
  }
  /* ---- vòng sóng radio từ cột ăng-ten: ra ngoài khi cuộn xuống, thu vào khi cuộn lên ---- */
  function ring(dir) {
    const bc = document.querySelector("#fx .beacon"); if (!on || !bc || document.querySelectorAll(".ring").length > 7) return;
    const r = bc.getBoundingClientRect(), el = document.createElement("div");
    el.className = "ring " + (dir > 0 ? "out" : "in"); el.style.left = r.left + r.width / 2 + "px"; el.style.top = r.top + 6 + "px";
    document.body.append(el); el.addEventListener("animationend", () => el.remove());
    bc.classList.add("hot"); clearTimeout(bc._t); bc._t = setTimeout(() => bc.classList.remove("hot"), 700);
  }
  function ripple(x, y) {
    if (!on || document.querySelector(".show")) return;
    for (let i = 0; i < 2; i++) { const el = document.createElement("div"); el.className = "ripple"; el.style.left = x + "px"; el.style.top = y + "px"; el.style.animationDelay = i * 0.14 + "s";
      document.body.append(el); el.addEventListener("animationend", () => el.remove()); }
  }
  let lastY = window.scrollY, lastRing = 0, tick = false;
  window.addEventListener("scroll", () => {
    if (tick) return; tick = true;
    requestAnimationFrame(() => {
      tick = false; const y = window.scrollY, dy = y - lastY, now = performance.now();
      document.getElementById("top").classList.toggle("scrolled", y > 8);
      if (on) { root.style.setProperty("--py", Math.max(-40, Math.min(40, y * 0.04)).toFixed(1) + "px"); }
      if (Math.abs(dy) > 6 && now - lastRing > 240) { ring(dy); lastRing = now; }
      lastY = y;
    });
  }, { passive: true });
  document.addEventListener("click", e => { ripple(e.clientX, e.clientY); const bc = document.querySelector("#fx .beacon"); if (bc && on) { bc.classList.add("hot"); clearTimeout(bc._t); bc._t = setTimeout(() => bc.classList.remove("hot"), 700); ring(1); } }, true);
  /* hiệu ứng vào trang mỗi khi chuyển màn hình */
  const app = document.getElementById("app"), _show = window.show;
  if (typeof _show === "function") window.show = function (...a) { const r = _show.apply(this, a); if (on) { app.classList.remove("enter"); void app.offsetWidth; app.classList.add("enter"); } return r; };
  /* nút bật/tắt */
  const foot = document.querySelector("footer.foot");
  if (foot) { const b = document.createElement("a"); b.id = "fxToggle"; b.href = "#"; b.style.marginLeft = "12px"; b.addEventListener("click", e => { e.preventDefault(); setOn(!on); }); foot.append(b); }
  setOn(on);
  if (on && app) app.classList.add("enter");
})();
