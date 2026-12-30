import { loadMapDataset } from './services/dataLoader.js';
import {
  getMapProgress,
  markExplored,
  toggleFavorite,
  recordQuizResult,
  resetMapProgress,
} from './services/storage.js';
import {
  getPwaInstallState,
  onPwaInstallStateChange,
  triggerPwaInstall,
} from './services/pwaInstall.js';
import { renderHomeView } from './components/HomeView.js';
import { createMapCanvas } from './components/MapCanvas.js';
import { renderInfoPanel } from './components/InfoPanel.js';
import { mountQuizView } from './components/QuizView.js';
import { MAP_CATALOG, getMapUiLabels } from './data/catalog.js';

const DEFAULT_MAP_ID = 'venezuela';
const ACTIVE_MAP_STORAGE_KEY = 'platedu_geo_active_map_v1';

function readInitialMapId() {
  try {
    const saved = window.localStorage.getItem(ACTIVE_MAP_STORAGE_KEY);
    if (saved && MAP_CATALOG.some((m) => m.id === saved && m.available)) {
      return saved;
    }
  } catch {
    // Ignorar errores de almacenamiento
  }
  return DEFAULT_MAP_ID;
}

function saveActiveMapId(mapId) {
  try {
    window.localStorage.setItem(ACTIVE_MAP_STORAGE_KEY, mapId);
  } catch {
    // Ignorar errores de almacenamiento
  }
}

/**
 * Escape text safely for HTML insertion.
 * @param {string} value
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const appRoot = document.getElementById('app');

const state = {
  mapId: readInitialMapId(),
  view: 'home', // 'home' | 'explorer' | 'quiz'
  dataset: null,
  progress: getMapProgress(readInitialMapId()),
  selectedId: null,
  activeRegionId: 'all',
  searchQuery: '',
  panelTab: 'card',
  isSheetExpanded: false,
};

let explorerRefs = null;

function renderLoading() {
  appRoot.innerHTML = `
    <div class="status-screen">
      <div class="status-card">
        <div class="spinner" aria-hidden="true"></div>
        <p>Cargando atlas geográfico...</p>
      </div>
    </div>
  `;
}

function renderError(message) {
  appRoot.innerHTML = `
    <div class="status-screen">
      <div class="status-card status-card--error">
        <h1>No se pudo iniciar el atlas</h1>
        <p>${escapeHtml(message)}</p>
        <button type="button" class="btn btn--primary" data-action="retry-load">Reintentar</button>
      </div>
    </div>
  `;
  appRoot.querySelector('[data-action="retry-load"]')?.addEventListener('click', bootstrap);
}

async function switchMap(nextMapId, targetView = 'home') {
  const entry = MAP_CATALOG.find((m) => m.id === nextMapId && m.available);
  if (!entry) return;

  if (nextMapId === state.mapId && state.dataset) {
    if (targetView === 'explorer') openExplorer(null);
    else if (targetView === 'quiz') openQuiz();
    else renderHome();
    return;
  }

  explorerRefs?.mapController?.destroy?.();
  explorerRefs = null;
  state.mapId = nextMapId;
  saveActiveMapId(nextMapId);
  state.selectedId = null;
  state.activeRegionId = 'all';
  state.searchQuery = '';
  renderLoading();

  try {
    state.dataset = await loadMapDataset(nextMapId);
    state.progress = getMapProgress(nextMapId);
    if (targetView === 'explorer') openExplorer(null);
    else if (targetView === 'quiz') openQuiz();
    else renderHome();
  } catch (err) {
    renderError(err instanceof Error ? err.message : 'Error inesperado al cargar el mapa.');
  }
}

function renderHome() {
  explorerRefs?.mapController?.destroy?.();
  explorerRefs = null;
  state.view = 'home';
  document.body.classList.remove('is-explorer-mode');
  renderHomeView(appRoot, {
    dataset: state.dataset,
    progress: state.progress,
    activeMapId: state.mapId,
    catalog: MAP_CATALOG,
    pwaState: getPwaInstallState(),
    onSelectMap: (nextMapId) => switchMap(nextMapId, 'home'),
    onOpenMapExplorer: (nextMapId) => switchMap(nextMapId || state.mapId, 'explorer'),
    onOpenMapQuiz: (nextMapId) => switchMap(nextMapId || state.mapId, 'quiz'),
    onOpenExplorer: (resumeEntityId) => {
      openExplorer(resumeEntityId);
    },
    onOpenQuiz: () => {
      openQuiz();
    },
    onResetProgress: () => {
      state.progress = resetMapProgress(state.mapId);
      state.selectedId = null;
      renderHome();
    },
    onInstallApp: triggerPwaInstall,
  });
}

function openQuiz() {
  explorerRefs?.mapController?.destroy?.();
  explorerRefs = null;
  state.view = 'quiz';
  document.body.classList.remove('is-explorer-mode');
  mountQuizView(appRoot, {
    dataset: state.dataset,
    progress: state.progress,
    onGoHome: () => {
      renderHome();
    },
    onOpenExplorer: (entityId) => {
      openExplorer(entityId);
    },
    onCompleteQuiz: (result) => {
      state.progress = recordQuizResult(state.mapId, result);
      return state.progress;
    },
  });
}

function openExplorer(initialEntityId = null) {
  explorerRefs?.mapController?.destroy?.();
  explorerRefs = null;
  state.view = 'explorer';
  state.activeRegionId = 'all';
  state.searchQuery = '';

  if (initialEntityId && state.dataset.entityById.has(initialEntityId)) {
    state.selectedId = initialEntityId;
    state.progress = markExplored(state.mapId, initialEntityId);
    state.panelTab = 'card';
    state.isSheetExpanded = true;
  } else {
    state.selectedId = null;
    state.panelTab = 'list';
    state.isSheetExpanded = false;
  }

  mountExplorerShell();
  syncExplorer();
}

function mountExplorerShell() {
  document.body.classList.add('is-explorer-mode');
  const labels = getMapUiLabels(state.dataset);

  const regionOptions = state.dataset.regions
    .map((region) => {
      const count = (state.dataset.entitiesByRegion.get(region.id) || []).length;
      return `<option value="${escapeHtml(region.id)}">${escapeHtml(region.name)} (${count})</option>`;
    })
    .join('');

  appRoot.innerHTML = `
    <div class="explorer-shell">
      <header class="explorer-header">
        <div class="explorer-header__left">
          <button type="button" class="btn btn--ghost btn--sm back-btn" data-action="go-home">
            <span aria-hidden="true">←</span>
            <span>Inicio</span>
          </button>
          <div class="explorer-title-group">
            <h1 class="explorer-title">${escapeHtml(labels.explorerTitle)}</h1>
            <span class="explorer-subtitle">Modo Explorador</span>
          </div>
        </div>

        <div class="explorer-header__controls">
          <div class="region-select-wrap">
            <label class="sr-only" for="region-filter-select">Filtrar por ${escapeHtml(labels.regionLabel.toLowerCase())}</label>
            <select id="region-filter-select" class="region-select">
              <option value="all">Todas las ${escapeHtml(labels.regionLabelPlural)} (${state.dataset.entities.length})</option>
              ${regionOptions}
            </select>
          </div>

          <div class="progress-chip" aria-live="polite" title="Territorios explorados en este navegador">
            <span class="progress-chip__dot" aria-hidden="true"></span>
            <span data-progress-counter>0 / ${state.dataset.entities.length}</span>
          </div>

          <button type="button" class="btn btn--secondary btn--sm header-quiz-btn" data-action="go-quiz">
            <span>🎯</span>
            <span class="header-quiz-btn__label">Quizes</span>
          </button>
        </div>
      </header>

      <main class="explorer-body">
        <section class="map-pane" aria-label="${escapeHtml(labels.mapAriaLabel)}"></section>
        <aside class="info-panel" aria-label="Ficha geográfica del territorio"></aside>
      </main>
    </div>
  `;

  const mapPane = appRoot.querySelector('.map-pane');
  const infoPanel = appRoot.querySelector('.info-panel');
  const regionSelect = appRoot.querySelector('#region-filter-select');
  const progressCounter = appRoot.querySelector('[data-progress-counter]');

  appRoot.querySelector('[data-action="go-home"]').addEventListener('click', () => {
    renderHome();
  });

  appRoot.querySelector('[data-action="go-quiz"]').addEventListener('click', () => {
    openQuiz();
  });

  regionSelect.addEventListener('change', (e) => {
    handleFilterRegion(e.target.value);
  });

  const mapController = createMapCanvas(mapPane, {
    dataset: state.dataset,
    onSelectEntity: (entityId) => handleSelectEntity(entityId),
    onFilterRegion: (regionId) => handleFilterRegion(regionId),
  });

  explorerRefs = {
    mapController,
    infoPanel,
    regionSelect,
    progressCounter,
  };
}

function handleSelectEntity(entityId) {
  if (!state.dataset.entityById.has(entityId)) return;
  state.selectedId = entityId;
  state.progress = markExplored(state.mapId, entityId);
  state.panelTab = 'card';
  state.isSheetExpanded = true;
  syncExplorer();
}

function handleFilterRegion(regionId) {
  state.activeRegionId = regionId || 'all';
  if (state.selectedId && state.activeRegionId !== 'all') {
    const selected = state.dataset.entityById.get(state.selectedId);
    if (selected && selected.regionId !== state.activeRegionId) {
      state.selectedId = null;
      state.panelTab = 'list';
    }
  }
  syncExplorer();
}

function syncExplorer() {
  if (!explorerRefs || state.view !== 'explorer') return;

  const { mapController, infoPanel, regionSelect, progressCounter } = explorerRefs;

  regionSelect.value = state.activeRegionId;
  const exploredCount = state.progress.exploredIds.filter((id) =>
    state.dataset.entityById.has(id)
  ).length;
  progressCounter.textContent = `${exploredCount} / ${state.dataset.entities.length}`;

  mapController.update({
    selectedId: state.selectedId,
    exploredIds: state.progress.exploredIds,
    favorites: state.progress.favorites,
    activeRegionId: state.activeRegionId,
  });

  renderInfoPanel(infoPanel, {
    dataset: state.dataset,
    selectedId: state.selectedId,
    exploredIds: state.progress.exploredIds,
    favorites: state.progress.favorites,
    activeRegionId: state.activeRegionId,
    searchQuery: state.searchQuery,
    panelTab: state.panelTab,
    isSheetExpanded: state.isSheetExpanded,
    onSelectEntity: (entityId) => handleSelectEntity(entityId),
    onToggleFavorite: (entityId) => {
      state.progress = toggleFavorite(state.mapId, entityId);
      syncExplorer();
    },
    onFocusEntity: (entityId) => {
      mapController.focusEntity(entityId);
      // On mobile, minimize sheet slightly or keep it visible? Collapse on mobile so user sees zoomed state clearly!
      if (window.innerWidth < 1024) {
        state.isSheetExpanded = false;
        syncExplorer();
      }
    },
    onSearchChange: (query) => {
      state.searchQuery = query;
      state.panelTab = 'list';
      syncExplorer();
    },
    onTabChange: (tab) => {
      state.panelTab = tab;
      syncExplorer();
    },
    onToggleSheet: (expanded) => {
      state.isSheetExpanded = expanded;
      syncExplorer();
    },
  });
}

function registerOfflineServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const isSecureOrLocal =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecureOrLocal) return;

  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
    // Ignorar silenciosamente si el entorno o navegador restringe Service Workers
  });
}

let pwaListenerRegistered = false;

async function bootstrap() {
  if (!pwaListenerRegistered) {
    pwaListenerRegistered = true;
    onPwaInstallStateChange(() => {
      if (state.view === 'home' && state.dataset) {
        renderHome();
      }
    });
  }
  registerOfflineServiceWorker();
  renderLoading();
  try {
    state.dataset = await loadMapDataset(state.mapId);
    state.progress = getMapProgress(state.mapId);
    renderHome();
  } catch (err) {
    if (state.mapId !== DEFAULT_MAP_ID) {
      try {
        state.mapId = DEFAULT_MAP_ID;
        saveActiveMapId(DEFAULT_MAP_ID);
        state.dataset = await loadMapDataset(DEFAULT_MAP_ID);
        state.progress = getMapProgress(DEFAULT_MAP_ID);
        renderHome();
        return;
      } catch (fallbackErr) {
        renderError(
          fallbackErr instanceof Error
            ? fallbackErr.message
            : 'Error inesperado al cargar los datos.'
        );
        return;
      }
    }
    renderError(err instanceof Error ? err.message : 'Error inesperado al cargar los datos.');
  }
}

bootstrap();
