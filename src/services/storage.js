const STORAGE_KEY = 'platedu_geo_v1';

/** In-memory fallback used if localStorage is blocked or unavailable. */
let memoryStore = { maps: {} };

/**
 * Create a clean default quiz statistics structure.
 */
function createEmptyQuizStats() {
  return {
    gamesPlayed: 0,
    totalCorrect: 0,
    totalQuestions: 0,
    bestScorePct: 0,
    bestStreak: 0,
    byMode: {},
  };
}

/**
 * Create a clean default progress object for a map pack.
 * @returns {{ exploredIds: string[], favorites: string[], lastSelectedId: string | null, updatedAt: string | null, quizStats: object }}
 */
function createEmptyProgress() {
  return {
    exploredIds: [],
    favorites: [],
    lastSelectedId: null,
    updatedAt: null,
    quizStats: createEmptyQuizStats(),
  };
}

/**
 * Safely read the full persisted payload from localStorage.
 */
function readRootStore() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { maps: {} };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.maps !== 'object') {
      return { maps: {} };
    }
    return parsed;
  } catch {
    return memoryStore;
  }
}

/**
 * Safely write the full persisted payload to localStorage.
 */
function writeRootStore(store) {
  memoryStore = store;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode access errors silently.
  }
}

/**
 * Normalize a map progress record to guarantee expected fields and types.
 */
function normalizeProgress(record) {
  if (!record || typeof record !== 'object') {
    return createEmptyProgress();
  }
  const rawQuiz = record.quizStats && typeof record.quizStats === 'object' ? record.quizStats : {};
  return {
    exploredIds: Array.isArray(record.exploredIds) ? [...new Set(record.exploredIds)] : [],
    favorites: Array.isArray(record.favorites) ? [...new Set(record.favorites)] : [],
    lastSelectedId: typeof record.lastSelectedId === 'string' ? record.lastSelectedId : null,
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : null,
    quizStats: {
      gamesPlayed: Number(rawQuiz.gamesPlayed || 0),
      totalCorrect: Number(rawQuiz.totalCorrect || 0),
      totalQuestions: Number(rawQuiz.totalQuestions || 0),
      bestScorePct: Number(rawQuiz.bestScorePct || 0),
      bestStreak: Number(rawQuiz.bestStreak || 0),
      byMode: rawQuiz.byMode && typeof rawQuiz.byMode === 'object' ? { ...rawQuiz.byMode } : {},
    },
  };
}

/**
 * Retrieve local progress for a given map identifier.
 * @param {string} mapId
 */
export function getMapProgress(mapId) {
  const store = readRootStore();
  return normalizeProgress(store.maps[mapId]);
}

/**
 * Mark an entity as explored and remember it as the most recently visited.
 * @param {string} mapId
 * @param {string} entityId
 */
export function markExplored(mapId, entityId) {
  const store = readRootStore();
  const current = normalizeProgress(store.maps[mapId]);

  if (!current.exploredIds.includes(entityId)) {
    current.exploredIds.push(entityId);
  }
  current.lastSelectedId = entityId;
  current.updatedAt = new Date().toISOString();

  store.maps[mapId] = current;
  writeRootStore(store);
  return current;
}

/**
 * Toggle favorite status for an entity in local progress.
 * @param {string} mapId
 * @param {string} entityId
 */
export function toggleFavorite(mapId, entityId) {
  const store = readRootStore();
  const current = normalizeProgress(store.maps[mapId]);

  if (current.favorites.includes(entityId)) {
    current.favorites = current.favorites.filter((id) => id !== entityId);
  } else {
    current.favorites.push(entityId);
  }
  current.updatedAt = new Date().toISOString();

  store.maps[mapId] = current;
  writeRootStore(store);
  return current;
}

/**
 * Record the results of a completed quiz session in localStorage.
 * @param {string} mapId
 * @param {{ mode: string, correct: number, total: number, bestStreak: number }} result
 */
export function recordQuizResult(mapId, { mode, correct, total, bestStreak }) {
  const store = readRootStore();
  const current = normalizeProgress(store.maps[mapId]);
  const safeTotal = Math.max(1, Number(total || 0));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Number(correct || 0)));
  const scorePct = Math.round((safeCorrect / safeTotal) * 100);

  const stats = current.quizStats;
  stats.gamesPlayed += 1;
  stats.totalCorrect += safeCorrect;
  stats.totalQuestions += safeTotal;
  stats.bestScorePct = Math.max(stats.bestScorePct, scorePct);
  stats.bestStreak = Math.max(stats.bestStreak, Number(bestStreak || 0));

  const prevModeBest = Number(stats.byMode[mode] || 0);
  stats.byMode[mode] = Math.max(prevModeBest, scorePct);

  current.updatedAt = new Date().toISOString();
  store.maps[mapId] = current;
  writeRootStore(store);
  return current;
}

/**
 * Reset all stored progress for a specific map.
 * @param {string} mapId
 */
export function resetMapProgress(mapId) {
  const store = readRootStore();
  const fresh = createEmptyProgress();
  store.maps[mapId] = fresh;
  writeRootStore(store);
  return fresh;
}
