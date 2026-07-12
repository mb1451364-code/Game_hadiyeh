/**
 * ui.js
 * رندر کردن صفحات، نقشه مراحل، مکانیزم اتصال حروف، منوها و HUD
 */

const UI = {
  selectedIndices: [],
  letters: [],
  isDragging: false,

  /* ---------------- ناوبری صفحات ---------------- */

  showScreen(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    const target = document.getElementById(id);
    target.classList.add("active");
    Animations.screenEnter(target);
    window.scrollTo(0, 0);
  },

  openModal(id) {
    document.getElementById(id).classList.add("open");
  },

  closeModal(id) {
    document.getElementById(id).classList.remove("open");
  },

  toast(message, icon = "✨") {
    const el = document.getElementById("toast");
    el.innerHTML = `<span>${icon}</span> ${message}`;
    el.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  },

  /* ---------------- HUD ---------------- */

  updateHUD() {
    const s = Game.state;
    document.querySelectorAll(".hud-coins").forEach(el => el.textContent = s.coins);
    document.querySelectorAll(".hud-hearts").forEach(el => this.renderHearts(el));
    document.querySelectorAll(".hud-level").forEach(el => el.textContent = s.level);
    document.querySelectorAll(".hud-rank").forEach(el => el.textContent = Game.getRank(s.level));
    document.querySelectorAll(".hud-xp-fill").forEach(el => {
      const req = Game.xpRequiredForLevel(s.level);
      el.style.width = Math.min(100, (s.xp / req) * 100) + "%";
    });
    document.querySelectorAll(".hud-xp-label").forEach(el => {
      el.textContent = `${s.xp} / ${Game.xpRequiredForLevel(s.level)}`;
    });
  },

  renderHearts(container) {
    const s = Game.state;
    container.innerHTML = "";
    for (let i = 0; i < s.maxHearts; i++) {
      const filled = i < s.hearts;
      container.innerHTML += `<span class="heart-icon ${filled ? "" : "empty"}">${filled ? "❤️" : "🖤"}</span>`;
    }
  },

  /* ---------------- نقشه مراحل ---------------- */

  renderMap() {
    const wrap = document.getElementById("mapPath");
    wrap.innerHTML = "";
    const total = QUESTIONS.length;
    const offsets = [10, 30, 55, 75, 55, 30]; // الگوی زیگزاگ افقی (درصد)

    QUESTIONS.forEach((q, idx) => {
      const stageId = q.id;
      const completed = Game.state.completedStages.includes(stageId);
      const unlocked = Game.isStageUnlocked(stageId);
      const isCurrent = stageId === Game.state.currentStage && !completed;
      const stars = Game.state.stars[stageId] || 0;

      const node = document.createElement("div");
      node.className = "stage-node" +
        (completed ? " completed" : "") +
        (isCurrent ? " current" : "") +
        (!unlocked ? " locked" : "");
      node.style.left = offsets[idx % offsets.length] + "%";
      node.style.top = (idx * 108 + 20) + "px";
      node.dataset.stage = stageId;

      node.innerHTML = `
        <div class="stage-node-inner">
          ${unlocked ? (completed ? "✅" : stageId) : "🔒"}
        </div>
        <div class="stage-stars">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>
        ${Game.isChestAvailable(stageId) ? '<div class="chest-badge">🎁</div>' : ""}
      `;

      if (unlocked) {
        node.addEventListener("click", () => App.openStage(stageId));
      }
      wrap.appendChild(node);
    });

    this.drawCloudPath(wrap, total, offsets);

    // اسکرول خودکار به مرحله فعلی
    requestAnimationFrame(() => {
      const currentNode = wrap.querySelector(".stage-node.current") || wrap.querySelector(".stage-node.locked");
      if (currentNode) currentNode.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  },

  drawCloudPath(wrap, total, offsets) {
    let svg = wrap.querySelector("svg.cloud-path");
    if (svg) svg.remove();
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "cloud-path");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", wrap.scrollHeight || total * 110);

    let d = "";
    const nodes = wrap.querySelectorAll(".stage-node");
    nodes.forEach((n, i) => {
      const x = n.offsetLeft + n.offsetWidth / 2;
      const y = n.offsetTop + n.offsetHeight / 2;
      d += (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
    });
    svg.innerHTML = `<path d="${d}" stroke="url(#pathGrad)" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="2 18"/>
      <defs><linearGradient id="pathGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#B39DDB"/><stop offset="50%" stop-color="#4FACFE"/><stop offset="100%" stop-color="#FFD54F"/>
      </linearGradient></defs>`;
    wrap.prepend(svg);
  },

  /* ---------------- صفحه بازی (اتصال حروف) ---------------- */

  renderQuestion(question) {
    document.getElementById("questionText").textContent = question.question;
    document.getElementById("stageLabel").textContent = `مرحله ${question.id} از ${QUESTIONS.length}`;
    this.letters = Game.buildLetterSet(question);
    this.selectedIndices = [];
    this.renderAnswerSlots(question.answer.length);
    this.renderLetterCircle();
    this.updateHUD();
  },

  renderAnswerSlots(count) {
    const wrap = document.getElementById("answerSlots");
    wrap.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const slot = document.createElement("div");
      slot.className = "answer-slot";
      slot.dataset.index = i;
      wrap.appendChild(slot);
    }
  },

  renderLetterCircle() {
    const circle = document.getElementById("letterCircle");
    circle.innerHTML = '<svg id="connectSvg"></svg>';
    const n = this.letters.length;
    const radius = circle.clientWidth ? circle.clientWidth * 0.36 : 110;
    const cx = circle.clientWidth / 2 || 130;
    const cy = circle.clientHeight / 2 || 130;

    this.letters.forEach((letter, i) => {
      const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = cx + radius * Math.cos(angle);
      const y = cy + radius * Math.sin(angle);
      const tile = document.createElement("div");
      tile.className = "letter-tile";
      tile.textContent = letter;
      tile.dataset.index = i;
      tile.style.left = `${x - 26}px`;
      tile.style.top = `${y - 26}px`;
      circle.appendChild(tile);
    });

    this.bindLetterEvents(circle);
  },

  bindLetterEvents(circle) {
    const onStart = (e, index) => {
      this.isDragging = true;
      this.selectLetter(index);
      e.preventDefault();
    };
    const onEnterDuringDrag = (index) => {
      if (this.isDragging) this.selectLetter(index);
    };
    const onEnd = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.finishSelection();
    };

    circle.querySelectorAll(".letter-tile").forEach(tile => {
      const idx = Number(tile.dataset.index);
      tile.addEventListener("pointerdown", (e) => onStart(e, idx));
      tile.addEventListener("pointerenter", () => onEnterDuringDrag(idx));
    });

    // برای موبایل: تشخیص المان زیر انگشت هنگام کشیدن
    circle.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el.classList.contains("letter-tile")) {
        onEnterDuringDrag(Number(el.dataset.index));
      }
    });

    document.addEventListener("pointerup", onEnd);
    document.addEventListener("pointercancel", onEnd);

    // پشتیبانی از تپ ساده (بدون کشیدن) برای دسترسی‌پذیری بیشتر
    circle.querySelectorAll(".letter-tile").forEach(tile => {
      tile.addEventListener("click", () => {
        if (this.isDragging) return;
        const idx = Number(tile.dataset.index);
        this.selectLetter(idx);
        this.finishSelection(true);
      });
    });
  },

  selectLetter(index) {
    if (this.selectedIndices.includes(index)) return;
    const tile = document.querySelector(`.letter-tile[data-index="${index}"]`);
    if (!tile) return;
    this.selectedIndices.push(index);
    tile.classList.add("selected");
    this.updateAnswerSlots();
    this.updateConnectLine();
    if (navigator.vibrate) navigator.vibrate(8);
    if (typeof Sound !== "undefined") Sound.tileSelect();
  },

  updateAnswerSlots() {
    const slots = document.querySelectorAll("#answerSlots .answer-slot");
    slots.forEach((slot, i) => {
      const letterIdx = this.selectedIndices[i];
      slot.textContent = letterIdx !== undefined ? this.letters[letterIdx] : "";
      slot.classList.toggle("filled", letterIdx !== undefined);
    });
  },

  updateConnectLine() {
    const svg = document.getElementById("connectSvg");
    if (!svg || this.selectedIndices.length === 0) { if (svg) svg.innerHTML = ""; return; }
    const points = this.selectedIndices.map(i => {
      const tile = document.querySelector(`.letter-tile[data-index="${i}"]`);
      const x = tile.offsetLeft + tile.offsetWidth / 2;
      const y = tile.offsetTop + tile.offsetHeight / 2;
      return `${x},${y}`;
    }).join(" ");
    svg.innerHTML = `<polyline points="${points}" stroke="#FFD54F" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`;
  },

  /** پس از رها کردن انگشت/ماوس، پاسخ بررسی می‌شود اگر تعداد حروف کامل باشد */
  finishSelection(forceCheck = false) {
    const answerLen = Game.currentQuestion.answer.length;
    if (this.selectedIndices.length < answerLen) {
      if (forceCheck) return; // منتظر بمان تا کامل شود
      return;
    }
    const typed = this.selectedIndices.map(i => this.letters[i]).join("");
    App.handleSubmit(typed);
  },

  clearSelection() {
    this.selectedIndices = [];
    document.querySelectorAll(".letter-tile.selected").forEach(t => t.classList.remove("selected"));
    this.updateAnswerSlots();
    this.updateConnectLine();
  },

  /* ---------------- فروشگاه ---------------- */

  renderShop() {
    document.getElementById("shopCoins").textContent = Game.state.coins;
  },

  /* ---------------- گردونه شانس ---------------- */

  renderWheel() {
    const wheel = document.getElementById("wheelDial");
    if (wheel.dataset.rendered) return;
    wheel.dataset.rendered = "true";
    const segments = ["🪙 ۳۰", "🪙 ۶۰", "❤️ ۱", "⭐ ۴۰", "💡 ۱", "💰 ۱۰۰"];
    const colors = ["#4FACFE", "#B39DDB", "#43A047", "#FFD54F", "#4FACFE", "#B39DDB"];
    const per = 360 / segments.length;
    let gradient = "conic-gradient(";
    segments.forEach((s, i) => {
      gradient += `${colors[i]} ${i * per}deg ${(i + 1) * per}deg${i < segments.length - 1 ? "," : ""}`;
    });
    gradient += ")";
    wheel.style.background = gradient;
    wheel.innerHTML = segments.map((s, i) => {
      const angle = i * per + per / 2;
      return `<span class="wheel-label" style="transform: rotate(${angle}deg) translate(0, -95px) rotate(${-angle}deg)">${s}</span>`;
    }).join("");
  },

  spinWheelAnimation(prizeIndex, totalSegments, onDone) {
    const wheel = document.getElementById("wheelDial");
    const per = 360 / totalSegments;
    const targetAngle = 360 * 5 + (360 - prizeIndex * per - per / 2);
    wheel.style.transition = "transform 3.2s cubic-bezier(.17,.67,.16,1)";
    wheel.style.transform = `rotate(${targetAngle}deg)`;
    setTimeout(onDone, 3300);
  },

  /* ---------------- درباره / پایان ---------------- */

  renderAbout() {
    document.getElementById("aboutVersion").textContent = "نسخه ۱.۰.۰";
    document.getElementById("aboutYear").textContent = new Date().getFullYear() + " (۱۴۰۳ شمسی)";
  },

  renderEndScreen() {
    document.getElementById("finalScore").textContent = Game.state.totalScore;
    document.getElementById("finalRank").textContent = Game.getRank(Game.state.level);
    document.getElementById("finalLevel").textContent = Game.state.level;
    const totalStars = Object.values(Game.state.stars).reduce((a, b) => a + b, 0);
    document.getElementById("finalStars").textContent = `${totalStars} / ${QUESTIONS.length * 3}`;
  }
};
