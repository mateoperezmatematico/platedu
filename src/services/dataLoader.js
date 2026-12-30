import venezuelaFallbackData from '../data/venezuela.data.js';
import suramericaFallbackData from '../data/suramerica.data.js';
import norteCentroAmericaFallbackData from '../data/norte-centro-america.data.js';
import europaFallbackData from '../data/europa.data.js';
import africaFallbackData from '../data/africa.data.js';
import asiaFallbackData from '../data/asia.data.js';
import oceaniaFallbackData from '../data/oceania.data.js';

const datasetCache = new Map();

const STATIC_FALLBACK_DATASETS = {
  venezuela: venezuelaFallbackData,
  suramerica: suramericaFallbackData,
  'norte-centro-america': norteCentroAmericaFallbackData,
  europa: europaFallbackData,
  africa: africaFallbackData,
  asia: asiaFallbackData,
  oceania: oceaniaFallbackData,
};

/**
 * Validate the minimal contract required by the map engine so any future
 * Universal Geography JSON file works out-of-the-box.
 * @param {unknown} payload
 * @param {string} mapId
 */
function validateDataset(payload, mapId) {
  if (!payload || typeof payload !== 'object') {
    throw new Error(`El paquete de mapa "${mapId}" no es un objeto JSON válido.`);
  }
  if (!payload.mapConfig || typeof payload.mapConfig.viewBox !== 'string') {
    throw new Error(`El paquete "${mapId}" no define mapConfig.viewBox.`);
  }
  if (!Array.isArray(payload.regions) || !Array.isArray(payload.entities) || payload.entities.length === 0) {
    throw new Error(`El paquete "${mapId}" debe incluir arreglos "regions" y "entities".`);
  }
}

/**
 * Load, validate, cache, and index a decoupled map dataset JSON from src/data/.
 * @param {string} mapId
 */
export async function loadMapDataset(mapId = 'venezuela') {
  if (!/^[a-z0-9-]+$/i.test(mapId)) {
    throw new Error(`Identificador de mapa inválido: "${mapId}".`);
  }

  if (datasetCache.has(mapId)) {
    return datasetCache.get(mapId);
  }

  const dataUrl = new URL(`../data/${mapId}.json`, import.meta.url);
  let rawData = null;
  let lastError = null;

  try {
    const response = await fetch(dataUrl, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    rawData = await response.json();
  } catch (fetchErr) {
    lastError = fetchErr;
    try {
      const module = await import(`../data/${mapId}.data.js`);
      rawData = module?.default ?? null;
    } catch (importErr) {
      lastError = importErr;
    }
  }

  // Final in-memory fallback when network switches or drops mid-session
  if (!rawData && STATIC_FALLBACK_DATASETS[mapId]) {
    rawData = STATIC_FALLBACK_DATASETS[mapId];
  }

  if (!rawData) {
    const detail = lastError instanceof Error ? lastError.message : 'Error de red';
    throw new Error(`No se pudo cargar el mapa "${mapId}" (${detail}).`);
  }

  validateDataset(rawData, mapId);

  const regionById = new Map();
  for (const region of rawData.regions) {
    regionById.set(region.id, region);
  }

  const entityById = new Map();
  const entitiesByRegion = new Map();

  for (const entity of rawData.entities) {
    entityById.set(entity.id, entity);
    if (!entitiesByRegion.has(entity.regionId)) {
      entitiesByRegion.set(entity.regionId, []);
    }
    entitiesByRegion.get(entity.regionId).push(entity);
  }

  const sortedEntities = [...rawData.entities].sort((a, b) =>
    a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })
  );

  const normalized = {
    ...rawData,
    entityById,
    regionById,
    entitiesByRegion,
    sortedEntities,
  };

  datasetCache.set(mapId, normalized);
  return normalized;
}
