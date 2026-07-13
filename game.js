/**
 * game.js
 * منطق اصلی بازی: امتیازدهی، قلب، XP، کمبو، راهنما و رتبه‌بندی
 */

const HEART_REGEN_MS = 30 * 60 * 1000; // ۳۰ دقیقه
const DAILY_REWARD_MS = 24 * 60 * 60 * 1000; // ۲۴ ساعت

const RANKS = [
  { min: 1,  max: 7,  title: "نوآموز" },
  { min: 8,  max: 14, title: "دانش‌آموز" },
  { min: 15, max: 21, title: "باهوش" },
  { min: 22, max: 28, title: "نخبه" },
  { min: 29, max: 36, title: "استاد" },
  { min: 37, max: 44, title: "علامه" },
  { min: 45, max: 50, title: "قهرمان هدیه‌های آسمان" }
];

const HINT_COSTS = {
  firstLetter: 15,
  removeExtra: 20,
  halfAnswer: 30,
  fullSolve: 50
};

const Game = {
  state: null,
  currentStage: null,
  currentQuestion: null,
  typedAnswer: "",
  usedHintThisStage: false,
  questionStartTime: null,

  init() {
    this.state = Storage.load();
    this.regenerateHearts();
    return this.state;
  },

  /* ---------------- مرحله‌ها ---------------- */

  getStage(id) {
    return QUESTIONS.find(q => q.id === id);
  },

  isStageUnlocked(id) {
    if (id === 1) return true;
    return this.state.completedStages.includes(id - 1);
  },

  startStage(id) {
    this.currentStage = id;
    this.currentQuestion = this.getStage(id);
    this.typedAnswer = "";
    this.usedHintThisStage = false;
    this.questionStartTime = Date.now();
    return this.currentQuestion;
  },

  /** حروف بازی را برای مرحله فعلی می‌سازد (پاسخ + چند حرف اضافه، به‌هم‌ریخته) */
  buildLetterSet(question) {
    const answerLetters = question.answer.split("");
    const extraCount = Math.max(2, 7 - answerLetters.length);
    const pool = DECOY_LETTERS.filter(l => !answerLetters.includes(l));
    const decoys = this.shuffle(pool).slice(0, extraCount);
    return this.shuffle([...answerLetters, ...decoys]);
  },

  shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  /* ---------------- پاسخ‌دهی ---------------- */

  submitAnswer(typed) {
    const correct = typed === this.currentQuestion.answer;
    if (correct) {
      return this.handleCorrect();
    }
    return this.handleWrong();
  },

  handleCorrect() {
    const alreadyCompleted = this.state.completedStages.includes(this.currentStage);
    const elapsedSec = (Date.now() - this.questionStartTime) / 1000;

    // ستاره‌دهی همیشه به‌روزرسانی می‌شود (حتی در تکرار مرحله)، تا بازیکن بتواند ستاره بهتر بگیرد
    let stars = 1;
    if (elapsedSec <= 20 && !this.usedHintThisStage) stars = 3;
    else if (elapsedSec <= 40 || !this.usedHintThisStage) stars = 2;
    const prevStars = this.state.stars[this.currentStage] || 0;
    this.state.stars[this.currentStage] = Math.max(prevStars, stars);

    if (!alreadyCompleted) {
      this.state.completedStages.push(this.currentStage);
    }

    const isLastStage = this.currentStage >= QUESTIONS.length;

    // امتیاز، سکه، کمبو و XP کامل فقط برای اولین بار تکمیل مرحله داده می‌شود
    // تا از فارم کردن امتیاز با تکرار یک مرحله جلوگیری شود
    let score = 0, multiplier = 1, coinsEarned = 0;

    if (!alreadyCompleted) {
      score = 100;
      if (elapsedSec <= 15) score += 50; // پاسخ سریع
      if (!this.usedHintThisStage) score += 30; // بدون راهنما

      this.state.combo += 1;
      this.state.bestCombo = Math.max(this.state.bestCombo, this.state.combo);
      multiplier = this.getComboMultiplier(this.state.combo);
      score = Math.round(score * multiplier);

      coinsEarned = 5;
      this.state.coins += coinsEarned;
      this.state.totalScore += score;
      this.addXP(score);

      if (isLastStage) {
        this.state.coins += 200; // پاداش برد کامل (فقط یک‌بار)
        coinsEarned += 200;
      } else {
        this.state.currentStage = Math.max(this.state.currentStage, this.currentStage + 1);
      }
    } else {
      // تکرار مرحله: کمبو را می‌شکند تا از افزایش نامحدود جلوگیری شود، ولی جایزه‌ی تمرینی کوچک می‌دهد
      this.state.combo = 0;
      coinsEarned = 2;
      this.state.coins += coinsEarned;
    }

    Storage.save();
    return { score, stars, multiplier, isLastStage, coinsEarned, alreadyCompleted };
  },

  handleWrong() {
    this.state.combo = 0;
    this.loseHeart();
    Storage.save();
    return { heartsLeft: this.state.hearts };
  },

  getComboMultiplier(combo) {
    if (combo >= 10) return 5;
    if (combo >= 5) return 3;
    if (combo >= 2) return 2;
    return 1;
  },

  /* ---------------- راهنما ---------------- */

  canAfford(cost) {
    return this.state.coins >= cost;
  },

  useHint(type) {
    const cost = HINT_COSTS[type];
    if (!this.canAfford(cost)) return { success: false, reason: "insufficient_coins" };
    this.state.coins -= cost;
    this.usedHintThisStage = true;
    Storage.save();
    return { success: true, cost };
  },

  /* ---------------- قلب ---------------- */

  loseHeart() {
    if (this.state.hearts > 0) {
      this.state.hearts -= 1;
      if (this.state.hearts < this.state.maxHearts && !this.state.lastHeartLostAt) {
        this.state.lastHeartLostAt = Date.now();
      }
    }
  },

  regenerateHearts() {
    if (this.state.hearts >= this.state.maxHearts) {
      this.state.lastHeartLostAt = null;
      return;
    }
    if (!this.state.lastHeartLostAt) {
      this.state.lastHeartLostAt = Date.now();
      Storage.save();
      return;
    }
    const elapsed = Date.now() - this.state.lastHeartLostAt;
    const heartsToAdd = Math.floor(elapsed / HEART_REGEN_MS);
    if (heartsToAdd > 0) {
      this.state.hearts = Math.min(this.state.maxHearts, this.state.hearts + heartsToAdd);
      if (this.state.hearts >= this.state.maxHearts) {
        this.state.lastHeartLostAt = null;
      } else {
        this.state.lastHeartLostAt += heartsToAdd * HEART_REGEN_MS;
      }
      Storage.save();
    }
  },

  msUntilNextHeart() {
    if (!this.state.lastHeartLostAt || this.state.hearts >= this.state.maxHearts) return 0;
    const elapsed = Date.now() - this.state.lastHeartLostAt;
    return Math.max(0, HEART_REGEN_MS - (elapsed % HEART_REGEN_MS));
  },

  buyHeart(cost = 30) {
    if (this.state.hearts >= this.state.maxHearts) return { success: false, reason: "full" };
    if (!this.canAfford(cost)) return { success: false, reason: "insufficient_coins" };
    this.state.coins -= cost;
    this.state.hearts += 1;
    Storage.save();
    return { success: true };
  },

  /* ---------------- XP و سطح ---------------- */

  xpRequiredForLevel(level) {
    return level * 100;
  },

  addXP(amount) {
    this.state.xp += amount;
    let leveledUp = false;
    while (this.state.level < 50 && this.state.xp >= this.xpRequiredForLevel(this.state.level)) {
      this.state.xp -= this.xpRequiredForLevel(this.state.level);
      this.state.level += 1;
      leveledUp = true;
    }
    return leveledUp;
  },

  getRank(level) {
    const r = RANKS.find(r => level >= r.min && level <= r.max);
    return r ? r.title : RANKS[RANKS.length - 1].title;
  },

  /* ---------------- جایزه روزانه ---------------- */

  canClaimDailyReward() {
    if (!this.state.lastDailyRewardAt) return true;
    return Date.now() - this.state.lastDailyRewardAt >= DAILY_REWARD_MS;
  },

  claimDailyReward() {
    if (!this.canClaimDailyReward()) return { success: false };
    const coins = 50;
    this.state.coins += coins;
    this.state.lastDailyRewardAt = Date.now();
    Storage.save();
    return { success: true, coins };
  },

  /* ---------------- گردونه شانس ---------------- */

  spinWheel(cost = 20) {
    if (!this.canAfford(cost)) return { success: false, reason: "insufficient_coins" };
    this.state.coins -= cost;
    const prizes = [
      { type: "coins", amount: 30, label: "۳۰ سکه", icon: "🪙" },
      { type: "coins", amount: 60, label: "۶۰ سکه", icon: "🪙" },
      { type: "heart", amount: 1, label: "۱ قلب", icon: "❤️" },
      { type: "xp", amount: 40, label: "۴۰ تجربه", icon: "⭐" },
      { type: "hint", amount: 1, label: "۱ راهنما", icon: "💡" },
      { type: "coins", amount: 100, label: "۱۰۰ سکه (جایزه بزرگ)", icon: "💰" }
    ];
    const prize = prizes[Math.floor(Math.random() * prizes.length)];
    this.applyPrize(prize);
    Storage.save();
    return { success: true, prize, prizes };
  },

  applyPrize(prize) {
    if (prize.type === "coins") this.state.coins += prize.amount;
    if (prize.type === "heart") this.state.hearts = Math.min(this.state.maxHearts, this.state.hearts + prize.amount);
    if (prize.type === "xp") this.addXP(prize.amount);
    if (prize.type === "hint") this.state.coins += 0; // راهنما به صورت سکه معادل در نظر گرفته می‌شود
  },

  /* ---------------- صندوق جایزه هر ۵ مرحله ---------------- */

  isChestAvailable(stageId) {
    return stageId % 5 === 0 &&
      this.state.completedStages.includes(stageId) &&
      !this.state.claimedChests.includes(stageId);
  }
};

if (typeof module !== "undefined") module.exports = { Game, RANKS, HINT_COSTS };
