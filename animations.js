/**
 * animations.js
 * افکت‌های بصری: کانفتی، پارتیکل، لرزش، درخشش، آتش‌بازی
 */

const Animations = {
  confettiColors: ["#FFD54F", "#4FACFE", "#43A047", "#B39DDB", "#FFFFFF"],

  /** انفجار کانفتی از یک نقطه‌ی مشخص (یا وسط صفحه) */
  confettiBurst(originX, originY, count = 60) {
    const container = document.getElementById("fx-layer");
    if (!container) return;
    const cx = originX ?? window.innerWidth / 2;
    const cy = originY ?? window.innerHeight / 2;

    for (let i = 0; i < count; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      const angle = Math.random() * Math.PI * 2;
      const distance = 120 + Math.random() * 180;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance - 80;
      const rotate = Math.random() * 720 - 360;
      const size = 6 + Math.random() * 6;
      const color = this.confettiColors[Math.floor(Math.random() * this.confettiColors.length)];

      piece.style.cssText = `
        left:${cx}px; top:${cy}px;
        width:${size}px; height:${size * 1.4}px;
        background:${color};
        --dx:${dx}px; --dy:${dy}px; --rot:${rotate}deg;
      `;
      container.appendChild(piece);
      piece.addEventListener("animationend", () => piece.remove());
    }
  },

  /** آتش‌بازی چند مرحله‌ای برای پایان بازی */
  fireworkShow(bursts = 5) {
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = 0; i < bursts; i++) {
      setTimeout(() => {
        this.confettiBurst(Math.random() * w, h * 0.3 + Math.random() * h * 0.3, 45);
      }, i * 350);
    }
  },

  /** لرزش یک المان (پاسخ اشتباه) */
  shake(el) {
    if (!el) return;
    el.classList.remove("shake-anim");
    void el.offsetWidth; // ری‌فلو برای ری‌استارت انیمیشن
    el.classList.add("shake-anim");
    el.addEventListener("animationend", () => el.classList.remove("shake-anim"), { once: true });
  },

  /** پالس درخشش دور یک المان (پاسخ صحیح / مرحله فعال) */
  glowPulse(el) {
    if (!el) return;
    el.classList.add("glow-pulse");
  },

  removeGlow(el) {
    if (!el) return;
    el.classList.remove("glow-pulse");
  },

  /** پرش کوتاه (bounce) برای بازخورد مثبت */
  bounce(el) {
    if (!el) return;
    el.classList.remove("bounce-anim");
    void el.offsetWidth;
    el.classList.add("bounce-anim");
    el.addEventListener("animationend", () => el.classList.remove("bounce-anim"), { once: true });
  },

  /** ذرات شناور پس‌زمینه در صفحه شروع */
  spawnBackgroundParticles(containerId = "bg-particles", count = 22) {
    const container = document.getElementById(containerId);
    if (!container || container.dataset.spawned) return;
    container.dataset.spawned = "true";
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      p.className = "bg-particle";
      const size = 3 + Math.random() * 7;
      p.style.cssText = `
        left:${Math.random() * 100}%;
        width:${size}px; height:${size}px;
        animation-duration:${8 + Math.random() * 10}s;
        animation-delay:${Math.random() * 6}s;
        opacity:${0.2 + Math.random() * 0.5};
      `;
      container.appendChild(p);
    }
  },

  /** انیمیشن ورود صفحه (fade + slide) */
  screenEnter(el) {
    if (!el) return;
    el.classList.remove("screen-enter");
    void el.offsetWidth;
    el.classList.add("screen-enter");
  }
};
