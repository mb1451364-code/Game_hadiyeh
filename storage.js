/**
 * storage.js
 * لایه‌ی ذخیره‌سازی بازی (localStorage)
 * تمام پیشرفت بازیکن (سکه، قلب، XP، مراحل، ستاره‌ها، تنظیمات) اینجا نگه‌داری می‌شود.
 */

const STORAGE_KEY = "hadiehayeAsemani_save_v1";

const DEFAULT_STATE = {
  coins: 50,
  hearts: 5,
  maxHearts: 5,
  lastHeartLostAt: null,     // زمان از دست دادن آخرین قلب (برای شمارش بازگشت)
  xp: 0,
  level: 1,                   // لول بازیکن (نه مرحله)
  currentStage: 1,            // مرحله‌ی فعلی که باید بازی شود
  completedStages: [],        // آرایه‌ی شماره مراحل تمام‌شده
  claimedChests: [],          // آرایه‌ی شماره مراحلی که صندوق جایزه‌شان گرفته شده
  stars: {},                  // { stageId: 1|2|3 }
  combo: 0,
  bestCombo: 0,
  totalScore: 0,
  lastDailyRewardAt: null,
  settings: {
    music: true,
    sound: true,
    theme: "sky"
  }
};

const Storage = {
  state: null,

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.state = { ...structuredClone(DEFAULT_STATE), ...JSON.parse(raw) };
      } else {
        this.state = structuredClone(DEFAULT_STATE);
      }
    } catch (e) {
      console.warn("خطا در بارگذاری ذخیره‌سازی، مقدار پیش‌فرض استفاده می‌شود.", e);
      this.state = structuredClone(DEFAULT_STATE);
    }
    return this.state;
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.warn("ذخیره‌سازی ناموفق بود.", e);
    }
  },

  reset() {
    this.state = structuredClone(DEFAULT_STATE);
    this.save();
    return this.state;
  },

  get() {
    return this.state;
  }
};

if (typeof module !== "undefined") module.exports = { Storage, DEFAULT_STATE };
