/**
 * script.js
 * نقطه‌ی ورود اصلی برنامه — رویدادها را به منطق بازی متصل می‌کند
 */

const App = {
  heartTimerInterval: null,

  init() {
    Game.init();
    UI.updateHUD();
    this.applySettingsToUI();
    this.bindStartScreen();
    this.bindMapScreen();
    this.bindGameScreen();
    this.bindShop();
    this.bindWheel();
    this.bindDailyReward();
    this.bindAboutAndEnd();
    this.bindSettingsAndGuideAndLeaderboard();
    this.startHeartTimer();
    Animations.spawnBackgroundParticles();
    this.registerServiceWorker();
    this.bindGlobalSounds();

    UI.showScreen("screen-start");
    this.maybeShowDailyRewardBadge();
  },

  /* ---------------- صفحه شروع ---------------- */

  bindStartScreen() {
    document.getElementById("btnPlay").addEventListener("click", () => {
      UI.renderMap();
      UI.showScreen("screen-map");
    });
    document.getElementById("btnSettings").addEventListener("click", () => UI.openModal("modal-settings"));
    document.getElementById("btnGuide").addEventListener("click", () => UI.openModal("modal-guide"));
    document.getElementById("btnLeaderboard").addEventListener("click", () => {
      this.renderLeaderboard();
      UI.openModal("modal-leaderboard");
    });
    document.getElementById("btnAbout").addEventListener("click", () => {
      UI.renderAbout();
      UI.showScreen("screen-about");
    });
    document.getElementById("btnDailyRewardStart").addEventListener("click", () => UI.openModal("modal-daily"));
  },

  renderLeaderboard() {
    const box = document.getElementById("leaderboardList");
    const s = Game.state;
    box.innerHTML = `
      <div class="lb-row"><span>امتیاز کل شما</span><b>${s.totalScore}</b></div>
      <div class="lb-row"><span>بالاترین کمبو</span><b>${s.bestCombo}x</b></div>
      <div class="lb-row"><span>سطح</span><b>${s.level} — ${Game.getRank(s.level)}</b></div>
      <div class="lb-row"><span>مراحل تکمیل‌شده</span><b>${s.completedStages.length} / ${QUESTIONS.length}</b></div>
      <p class="lb-note">🏆 جدول امتیازات آنلاین در نسخه‌های بعدی اضافه خواهد شد.</p>
    `;
  },

  /* ---------------- نقشه مراحل ---------------- */

  bindMapScreen() {
    document.getElementById("btnMapBack").addEventListener("click", () => UI.showScreen("screen-start"));
    document.getElementById("btnMapShop").addEventListener("click", () => {
      UI.renderShop();
      UI.openModal("modal-shop");
    });
    document.getElementById("btnMapWheel").addEventListener("click", () => {
      UI.renderWheel();
      UI.openModal("modal-wheel");
    });
  },

  openStage(stageId) {
    const q = Game.startStage(stageId);
    UI.renderQuestion(q);
    UI.showScreen("screen-game");
  },

  /* ---------------- صفحه بازی ---------------- */

  bindGameScreen() {
    document.getElementById("btnGameBack").addEventListener("click", () => {
      UI.renderMap();
      UI.showScreen("screen-map");
    });
    document.getElementById("btnClearAnswer").addEventListener("click", () => UI.clearSelection());

    document.getElementById("hintFirstLetter").addEventListener("click", () => this.useHint("firstLetter"));
    document.getElementById("hintRemoveExtra").addEventListener("click", () => this.useHint("removeExtra"));
    document.getElementById("hintHalfAnswer").addEventListener("click", () => this.useHint("halfAnswer"));
    document.getElementById("hintFullSolve").addEventListener("click", () => this.useHint("fullSolve"));
  },

  useHint(type) {
    if (Game.state.hearts <= 0) { UI.toast("قلب کافی ندارید!", "💔"); return; }
    const result = Game.useHint(type);
    if (!result.success) { UI.toast("سکه کافی نیست!", "🪙"); return; }
    UI.updateHUD();
    const answer = Game.currentQuestion.answer;

    if (type === "firstLetter") {
      const idx = UI.letters.findIndex(l => l === answer[0]);
      if (idx > -1) UI.selectLetter(idx);
    } else if (type === "removeExtra") {
      const answerSet = new Set(answer.split(""));
      document.querySelectorAll(".letter-tile").forEach(tile => {
        const i = Number(tile.dataset.index);
        if (!answerSet.has(UI.letters[i]) && !UI.selectedIndices.includes(i)) {
          tile.classList.add("disabled-tile");
        }
      });
    } else if (type === "halfAnswer") {
      const half = Math.ceil(answer.length / 2);
      UI.clearSelection();
      for (let i = 0; i < half; i++) {
        const idx = UI.letters.findIndex((l, li) => l === answer[i] && !UI.selectedIndices.includes(li));
        if (idx > -1) UI.selectLetter(idx);
      }
    } else if (type === "fullSolve") {
      UI.clearSelection();
      answer.split("").forEach(ch => {
        const idx = UI.letters.findIndex((l, li) => l === ch && !UI.selectedIndices.includes(li));
        if (idx > -1) UI.selectLetter(idx);
      });
      setTimeout(() => UI.finishSelection(true), 400);
    }
    UI.toast("راهنما فعال شد", "💡");
  },

  handleSubmit(typed) {
    const answerBox = document.getElementById("answerSlots");
    if (typed === Game.currentQuestion.answer) {
      const levelBefore = Game.state.level;
      const result = Game.handleCorrect();
      Sound.correct();
      if (Game.state.level > levelBefore) setTimeout(() => Sound.levelUp(), 500);
      Animations.bounce(answerBox);
      Animations.confettiBurst();
      Animations.glowPulse(answerBox);
      UI.updateHUD();
      if (result.alreadyCompleted) {
        UI.toast("آفرین! درست بود 🎉 (این مرحله قبلاً تکمیل شده)", "✅");
      } else {
        UI.toast(`آفرین! +${result.score} امتیاز ${result.multiplier > 1 ? "(x" + result.multiplier + " کمبو)" : ""}`, "🎉");
      }

      setTimeout(() => {
        Animations.removeGlow(answerBox);
        if (result.isLastStage) {
          UI.renderEndScreen();
          Animations.fireworkShow();
          UI.showScreen("screen-end");
        } else if (Game.isChestAvailable(Game.currentStage)) {
          this.openChest();
        } else {
          UI.renderMap();
          UI.showScreen("screen-map");
        }
      }, 1400);
    } else {
      Game.handleWrong();
      Sound.wrong();
      Animations.shake(answerBox);
      UI.updateHUD();
      UI.toast("پاسخ اشتباه بود، دوباره امتحان کن", "❌");
      setTimeout(() => UI.clearSelection(), 500);

      if (Game.state.hearts <= 0) {
        setTimeout(() => {
          UI.toast("قلب‌هایت تمام شد! کمی صبر کن یا از فروشگاه بخر.", "💔");
          UI.renderMap();
          UI.showScreen("screen-map");
        }, 900);
      }
    }
  },

  openChest() {
    const box = document.getElementById("chestReward");
    const coins = 40;
    Game.state.coins += coins;
    Game.state.claimedChests.push(Game.currentStage);
    Storage.save();
    Sound.chest();
    box.textContent = `🎁 صندوق جایزه باز شد! +${coins} سکه`;
    UI.openModal("modal-chest");
    UI.updateHUD();
    document.getElementById("btnChestClose").onclick = () => {
      UI.closeModal("modal-chest");
      UI.renderMap();
      UI.showScreen("screen-map");
    };
  },

  /* ---------------- فروشگاه ---------------- */

  bindShop() {
    document.getElementById("btnShopClose").addEventListener("click", () => UI.closeModal("modal-shop"));
    document.querySelectorAll(".shop-item[data-buy]").forEach(btn => {
      btn.addEventListener("click", () => this.buyShopItem(btn.dataset.buy, Number(btn.dataset.cost)));
    });
  },

  buyShopItem(item, cost) {
    if (item === "heart") {
      const r = Game.buyHeart(cost);
      if (!r.success) { UI.toast(r.reason === "full" ? "قلب‌هایت پره!" : "سکه کافی نیست!", "🪙"); return; }
      Sound.coin();
      UI.toast("۱ قلب اضافه شد", "❤️");
    } else {
      if (!Game.canAfford(cost)) { UI.toast("سکه کافی نیست!", "🪙"); return; }
      Game.state.coins -= cost;
      Storage.save();
      Sound.coin();
      UI.toast("خریداری شد! از داخل مرحله استفاده کن.", "🛍️");
    }
    UI.updateHUD();
    UI.renderShop();
  },

  /* ---------------- گردونه شانس ---------------- */

  bindWheel() {
    document.getElementById("btnWheelClose").addEventListener("click", () => UI.closeModal("modal-wheel"));
    document.getElementById("btnSpinWheel").addEventListener("click", () => {
      const result = Game.spinWheel(20);
      if (!result.success) { UI.toast("سکه کافی نیست!", "🪙"); return; }
      const tickInterval = setInterval(() => Sound.wheelTick(), 90);
      const idx = result.prizes.indexOf(result.prize);
      UI.spinWheelAnimation(idx, result.prizes.length, () => {
        clearInterval(tickInterval);
        Sound.coin();
        Animations.confettiBurst();
        UI.toast(`جایزه شما: ${result.prize.label}`, result.prize.icon);
        UI.updateHUD();
      });
    });
  },

  /* ---------------- جایزه روزانه ---------------- */

  bindDailyReward() {
    document.getElementById("btnClaimDaily").addEventListener("click", () => {
      const r = Game.claimDailyReward();
      if (!r.success) { UI.toast("فردا دوباره سر بزن!", "⏳"); return; }
      Sound.coin();
      Animations.confettiBurst();
      UI.toast(`+${r.coins} سکه دریافت شد!`, "🎁");
      UI.updateHUD();
      UI.closeModal("modal-daily");
    });
  },

  maybeShowDailyRewardBadge() {
    const badge = document.getElementById("dailyBadge");
    if (badge) badge.style.display = Game.canClaimDailyReward() ? "flex" : "none";
  },

  /* ---------------- درباره / پایان ---------------- */

  bindAboutAndEnd() {
    document.getElementById("btnAboutBack").addEventListener("click", () => UI.showScreen("screen-start"));
    document.getElementById("btnEndHome").addEventListener("click", () => UI.showScreen("screen-start"));
  },

  /* ---------------- تنظیمات / راهنما / رکوردها ---------------- */

  bindSettingsAndGuideAndLeaderboard() {
    document.getElementById("btnSettingsClose").addEventListener("click", () => UI.closeModal("modal-settings"));
    document.getElementById("btnGuideClose").addEventListener("click", () => UI.closeModal("modal-guide"));
    document.getElementById("btnLeaderboardClose").addEventListener("click", () => UI.closeModal("modal-leaderboard"));
    document.getElementById("btnDailyClose").addEventListener("click", () => UI.closeModal("modal-daily"));

    document.getElementById("toggleMusic").addEventListener("change", (e) => {
      Game.state.settings.music = e.target.checked;
      Storage.save();
      Sound.toggleMusic(e.target.checked);
    });
    document.getElementById("toggleSound").addEventListener("change", (e) => {
      Game.state.settings.sound = e.target.checked;
      Storage.save();
    });
    document.querySelectorAll(".theme-swatch").forEach(sw => {
      sw.addEventListener("click", () => {
        document.querySelectorAll(".theme-swatch").forEach(s => s.classList.remove("active"));
        sw.classList.add("active");
        Game.state.settings.theme = sw.dataset.theme;
        document.body.dataset.theme = sw.dataset.theme;
        Storage.save();
      });
    });

    document.getElementById("btnResetProgress").addEventListener("click", () => {
      if (confirm("آیا مطمئن هستید؟ تمام پیشرفت بازی پاک خواهد شد.")) {
        Storage.reset();
        Game.init();
        UI.updateHUD();
        UI.toast("پیشرفت بازی بازنشانی شد.", "🔄");
        UI.closeModal("modal-settings");
        UI.showScreen("screen-start");
      }
    });
  },

  applySettingsToUI() {
    document.getElementById("toggleMusic").checked = Game.state.settings.music;
    document.getElementById("toggleSound").checked = Game.state.settings.sound;
    document.body.dataset.theme = Game.state.settings.theme;
    document.querySelectorAll(".theme-swatch").forEach(sw => {
      sw.classList.toggle("active", sw.dataset.theme === Game.state.settings.theme);
    });
  },

  /* ---------------- تایمر بازگشت قلب ---------------- */

  startHeartTimer() {
    clearInterval(this.heartTimerInterval);
    this.heartTimerInterval = setInterval(() => {
      Game.regenerateHearts();
      UI.updateHUD();
      const ms = Game.msUntilNextHeart();
      const label = document.getElementById("heartTimerLabel");
      if (label) {
        if (ms > 0) {
          const min = Math.floor(ms / 60000);
          const sec = Math.floor((ms % 60000) / 1000);
          label.textContent = `⏳ قلب بعدی: ${min}:${String(sec).padStart(2, "0")}`;
        } else {
          label.textContent = "";
        }
      }
    }, 1000);
  },

  /* ---------------- صدا ---------------- */

  bindGlobalSounds() {
    const unlockOnce = () => {
      Sound.unlock();
      document.removeEventListener("pointerdown", unlockOnce);
    };
    document.addEventListener("pointerdown", unlockOnce);

    // صدای کلیک برای همه‌ی دکمه‌های تعاملی (به‌جز حروف که صدای مخصوص خودشان را دارند)
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn, .icon-btn, .hint-chip, .shop-item, .theme-swatch, .stage-node");
      if (btn) Sound.click();
    });
  },

  /* ---------------- PWA ---------------- */

  registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("service-worker.js").catch(() => {
        console.warn("Service worker ثبت نشد (احتمالاً در حالت پیش‌نمایش محلی هستید).");
      });
    }
  }
};

document.addEventListener("DOMContentLoaded", () => App.init());
