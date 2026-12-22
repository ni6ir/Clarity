(function () {
const Clarity = window.Clarity = window.Clarity || {};
const KEYS = {
  questions: "clarity_questions_v1",
  attempts: "clarity_attempts_v1",
  settings: "clarity_settings_v1",
  activeExam: "clarity_active_exam_v1"
};

function scopedKey(key, userId) {
  const user = userId || (Clarity.Auth && Clarity.Auth.getCurrentUser());
  return `${key}__${user ? user.id || user : "guest"}`;
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    console.error(`Could not read ${key} from localStorage:`, error);
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save ${key} to localStorage:`, error);
    return false;
  }
}

function migrateLegacyData(userId) {
  try {
    const marker = "clarity_legacy_data_migrated_v1";
    if (localStorage.getItem(marker) === "1") return false;
    Object.values(KEYS).forEach((legacyKey) => {
      const oldValue = localStorage.getItem(legacyKey);
      const newKey = scopedKey(legacyKey, userId);
      if (oldValue !== null && localStorage.getItem(newKey) === null) {
        localStorage.setItem(newKey, oldValue);
      }
    });
    localStorage.setItem(marker, "1");
    return true;
  } catch (error) {
    console.error("Could not migrate previous Clarity data:", error);
    return false;
  }
}

function getQuestions() {
  const key = scopedKey(KEYS.questions);
  const saved = readJSON(key, null);
  if (Array.isArray(saved) && saved.length > 0) return saved;
  writeJSON(key, Clarity.starterQuestions);
  return structuredClone(Clarity.starterQuestions);
}

function saveQuestions(questions) {
  return writeJSON(scopedKey(KEYS.questions), questions);
}

function resetQuestions() {
  const copy = structuredClone(Clarity.starterQuestions);
  writeJSON(scopedKey(KEYS.questions), copy);
  return copy;
}

function getAttempts() {
  const value = readJSON(scopedKey(KEYS.attempts), []);
  return Array.isArray(value) ? value : [];
}

function saveAttempt(attempt) {
  const attempts = getAttempts();
  attempts.unshift(attempt);
  return writeJSON(scopedKey(KEYS.attempts), attempts.slice(0, 100));
}

function deleteAttempt(id) {
  return writeJSON(scopedKey(KEYS.attempts), getAttempts().filter((attempt) => attempt.id !== id));
}

function getSettings() {
  const user = Clarity.Auth && Clarity.Auth.getCurrentUser();
  return readJSON(scopedKey(KEYS.settings), { studentName: user ? user.name : "Student" });
}

function saveSettings(settings) {
  return writeJSON(scopedKey(KEYS.settings), settings);
}

function saveActiveExam(exam) {
  const key = scopedKey(KEYS.activeExam);
  if (exam) return writeJSON(key, exam);
  localStorage.removeItem(key);
  return true;
}

function getActiveExam() {
  return readJSON(scopedKey(KEYS.activeExam), null);
}

function clearAllAppData() {
  const user = Clarity.Auth && Clarity.Auth.getCurrentUser();
  Object.values(KEYS).forEach((key) => localStorage.removeItem(scopedKey(key, user)));
}

Clarity.Storage = {
  getQuestions, saveQuestions, resetQuestions, getAttempts, saveAttempt,
  deleteAttempt, getSettings, saveSettings, saveActiveExam, getActiveExam,
  clearAllAppData, migrateLegacyData
};
})();
