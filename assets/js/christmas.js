/* ==========================================================================
   NADIA'S DIARY — CHRISTMAS INVITATION MODULE (Dec 2026)
   --------------------------------------------------------------------------
   Concise, bright rose-champagne & gold invitation banner on Home linking
   to the dedicated Christmas Wonderland page (./christmas.html).
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const IS_HOME =
    location.pathname === "/" ||
    /\/(index\.html)?(\?.*)?$/.test(location.pathname) ||
    /\/index$/.test(location.pathname);

  function nextChristmasDate() {
    const now = new Date();
    const y = now.getFullYear();
    const target = new Date(y, 11, 25, 0, 0, 0);
    if (now.getMonth() === 11 && now.getDate() === 25) return null;
    if (now > target) return new Date(y + 1, 11, 25, 0, 0, 0);
    return target;
  }

  function mountHomeInvite() {
    if (!IS_HOME || $("#xmasInviteSection")) return;
    const main = $("main");
    if (!main) return;

    const section = document.createElement("section");
    section.id = "xmasInviteSection";
    section.className = "xmas-invite-section reveal";
    section.setAttribute("aria-label", "Christmas Wonderland feature");
    section.innerHTML = `
      <div class="xmas-invite-card">
        <div class="xmas-invite-copy">
          <p class="xmas-invite-eyebrow">NOËL 2026 ✦</p>
          <h2>Nadia's <em>Christmas Wonderland</em></h2>
          <div class="xmas-invite-pills">
            <span>Couture Tree</span>
            <span>Snowglobe</span>
            <span>24-Day Advent</span>
            <span>Santa's List</span>
          </div>
          <a class="xmas-invite-cta" href="./christmas.html">
            <span>Open Christmas Wonderland</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>
        <div class="xmas-invite-aside">
          <div class="xmas-invite-countdown" id="homeXmasCountdown">
            <div class="xic-unit"><strong id="hxcDays">--</strong><span>Days</span></div>
            <div class="xic-unit"><strong id="hxcHours">--</strong><span>Hrs</span></div>
            <div class="xic-unit"><strong id="hxcMins">--</strong><span>Min</span></div>
            <div class="xic-unit"><strong id="hxcSecs">--</strong><span>Sec</span></div>
          </div>
          <p class="xmas-invite-note" id="homeXmasNote">until Christmas Day ♡</p>
        </div>
      </div>`;

    const anchor = $("#littleDashboard") || $("#sectionCards") || main.lastElementChild;
    if (anchor && anchor.parentNode === main) main.insertBefore(section, anchor);
    else main.appendChild(section);

    function tick() {
      const target = nextChristmasDate();
      const note = $("#homeXmasNote");
      if (!target) {
        ["#hxcDays", "#hxcHours", "#hxcMins", "#hxcSecs"].forEach((id) => {
          const n = $(id);
          if (n) n.textContent = "00";
        });
        if (note) note.textContent = "Merry Christmas, Nadia ✦";
        return;
      }
      const diff = Math.max(0, target.getTime() - Date.now());
      const set = (id, v) => { const n = $(id); if (n) n.textContent = String(v).padStart(2, "0"); };
      set("#hxcDays", Math.floor(diff / 86400000));
      set("#hxcHours", Math.floor((diff % 86400000) / 3600000));
      set("#hxcMins", Math.floor((diff % 3600000) / 60000));
      set("#hxcSecs", Math.floor((diff % 60000) / 1000));
    }
    tick();
    setInterval(tick, 1000);
    if (window.DiaryMagic && window.DiaryMagic.initReveals) {
      try { window.DiaryMagic.initReveals(); } catch (e) {}
    }
  }

  function init() {
    try { mountHomeInvite(); } catch (e) { console.warn("xmas invite:", e.message); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
