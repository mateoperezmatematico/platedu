import { getMapUiLabels } from '../data/catalog.js';

/**
 * Escape text safely before interpolating into HTML templates.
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

/**
 * Normalize text for accent-insensitive Spanish search.
 * @param {string} text
 */
function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Render an educational detail block inside the entity info card.
 * @param {{ modifier: string, icon: string, heading: string, items?: string[], asChips?: boolean }} config
 */
function renderDetailSection({ modifier, icon, heading, items, asChips = false }) {
  if (!Array.isArray(items) || items.length === 0) return '';
  const body = asChips
    ? `<div class="detail-chips">${items
        .map((item) => `<span class="detail-chip">${escapeHtml(item)}</span>`)
        .join('')}</div>`
    : `<ul class="detail-list">${items
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join('')}</ul>`;

  return `
    <div class="detail-section detail-section--${escapeHtml(modifier)}">
      <h3 class="detail-section__header">
        <span class="detail-section__icon" aria-hidden="true">${icon}</span>
        <span>${escapeHtml(heading)}</span>
      </h3>
      ${body}
    </div>
  `;
}

/**
 * Render the Explorer Ficha Básica panel (side panel on desktop, bottom sheet on mobile).
 * @param {HTMLElement} container
 * @param {{
 *   dataset: object,
 *   selectedId: string | null,
 *   exploredIds: string[],
 *   favorites: string[],
 *   activeRegionId: string,
 *   searchQuery: string,
 *   panelTab: 'card' | 'list',
 *   isSheetExpanded: boolean,
 *   onSelectEntity: (entityId: string) => void,
 *   onToggleFavorite: (entityId: string) => void,
 *   onFocusEntity: (entityId: string) => void,
 *   onSearchChange: (query: string) => void,
 *   onTabChange: (tab: 'card' | 'list') => void,
 *   onToggleSheet: (expanded: boolean) => void,
 * }} state
 */
export function renderInfoPanel(container, state) {
  const {
    dataset,
    selectedId,
    exploredIds,
    favorites,
    activeRegionId,
    searchQuery,
    panelTab,
    isSheetExpanded,
    onSelectEntity,
    onToggleFavorite,
    onFocusEntity,
    onSearchChange,
    onTabChange,
    onToggleSheet,
  } = state;

  const isBasicUniversal = dataset.mode === 'universal-basic';
  const labels = getMapUiLabels(dataset);
  const exploredSet = new Set(exploredIds);
  const favoriteSet = new Set(favorites);
  const selectedEntity = selectedId ? dataset.entityById.get(selectedId) : null;
  const selectedRegion = selectedEntity ? dataset.regionById.get(selectedEntity.regionId) : null;

  // Compute filtered list for directory & Prev/Next navigation
  const queryNorm = normalizeText(searchQuery.trim());
  const visibleEntities = dataset.sortedEntities.filter((entity) => {
    const matchesRegion = activeRegionId === 'all' || entity.regionId === activeRegionId;
    if (!matchesRegion) return false;
    if (!queryNorm) return true;
    const extraTerms = [
      entity.climate,
      entity.coatOfArms?.description,
      ...(Array.isArray(entity.naturalResources) ? entity.naturalResources : []),
      ...(Array.isArray(entity.gastronomy) ? entity.gastronomy : []),
      ...(Array.isArray(entity.traditions) ? entity.traditions : []),
      ...(Array.isArray(entity.landmarks) ? entity.landmarks : []),
    ].join(' ');
    const haystack = normalizeText(
      `${entity.name} ${entity.capital} ${entity.regionName} ${entity.locationText || ''} ${extraTerms}`
    );
    return haystack.includes(queryNorm);
  });

  const navSource = visibleEntities.some((e) => e.id === selectedId)
    ? visibleEntities
    : dataset.sortedEntities;
  const currentIndex = selectedEntity
    ? navSource.findIndex((e) => e.id === selectedEntity.id)
    : -1;
  const prevEntity =
    currentIndex > -1
      ? navSource[(currentIndex - 1 + navSource.length) % navSource.length]
      : navSource[0] || null;
  const nextEntity =
    currentIndex > -1
      ? navSource[(currentIndex + 1) % navSource.length]
      : navSource[0] || null;

  const showDirectory = panelTab === 'list' || !selectedEntity;

  container.classList.toggle('is-expanded', Boolean(isSheetExpanded));
  container.classList.toggle('has-selection', Boolean(selectedEntity));

  const mobileBarHtml = selectedEntity
    ? `
      <div class="sheet-bar" data-action="toggle-sheet" role="button" tabindex="0" aria-expanded="${Boolean(
        isSheetExpanded
      )}">
        <span class="sheet-bar__grabber" aria-hidden="true"></span>
        <div class="sheet-bar__row">
          <div class="sheet-bar__summary">
            ${
              selectedEntity.flag?.url
                ? `<img class="sheet-bar__flag" src="${escapeHtml(selectedEntity.flag.url)}" alt="${escapeHtml(
                    selectedEntity.flag.alt || `Bandera de ${selectedEntity.name}`
                  )}" decoding="async" />`
                : `<span class="region-dot" style="background:${escapeHtml(selectedRegion?.color || '#0f4c81')}"></span>`
            }
            <div class="sheet-bar__text">
              <strong class="sheet-bar__title">${escapeHtml(selectedEntity.name)}</strong>
              <span class="sheet-bar__sub">
                Capital: ${escapeHtml(selectedEntity.capital)} · ${escapeHtml(selectedEntity.regionName)}
              </span>
            </div>
          </div>
          <span class="sheet-bar__cta">
            ${isSheetExpanded ? 'Ocultar ▼' : 'Ver ficha ▲'}
          </span>
        </div>
      </div>
    `
    : `
      <div class="sheet-bar" data-action="toggle-sheet" role="button" tabindex="0" aria-expanded="${Boolean(
        isSheetExpanded
      )}">
        <span class="sheet-bar__grabber" aria-hidden="true"></span>
        <div class="sheet-bar__row">
          <div class="sheet-bar__summary">
            <div class="sheet-bar__text">
              <strong class="sheet-bar__title">Modo Explorador</strong>
              <span class="sheet-bar__sub">Toca un ${escapeHtml(labels.entitySingular)} en el mapa para ver su ficha</span>
            </div>
          </div>
          <span class="sheet-bar__cta">
            ${isSheetExpanded ? 'Mapa ▼' : `Lista (${visibleEntities.length}) ▲`}
          </span>
        </div>
      </div>
    `;

  const extraFactsHtml =
    !isBasicUniversal && selectedEntity
      ? `
        <section class="extra-facts" aria-label="Datos geográficos complementarios">
          <div class="meta-grid">
            <div class="meta-item">
              <span class="meta-item__label">Superficie</span>
              <span class="meta-item__value">${Number(selectedEntity.surfaceKm2).toLocaleString('es-VE')} km²</span>
            </div>
            <div class="meta-item">
              <span class="meta-item__label">Población aprox.</span>
              <span class="meta-item__value">${escapeHtml(selectedEntity.populationApprox)}</span>
            </div>
            <div class="meta-item">
              <span class="meta-item__label">Gentilicio</span>
              <span class="meta-item__value">${escapeHtml(selectedEntity.demonym)}</span>
            </div>
            <div class="meta-item">
              <span class="meta-item__label">Relieve</span>
              <span class="meta-item__value">${escapeHtml(selectedEntity.relief)}</span>
            </div>
            ${
              selectedEntity.climate
                ? `<div class="meta-item meta-item--wide">
                    <span class="meta-item__label">Clima y bioma</span>
                    <span class="meta-item__value">${escapeHtml(selectedEntity.climate)}</span>
                  </div>`
                : ''
            }
          </div>

          <div class="summary-block">
            <h3 class="subsection-heading">Síntesis geográfica</h3>
            <p class="summary-block__text">${escapeHtml(selectedEntity.summary)}</p>
          </div>

          ${
            Array.isArray(selectedEntity.landmarks) && selectedEntity.landmarks.length > 0
              ? `<div class="landmarks-block">
                  <h3 class="subsection-heading">Hitos destacados</h3>
                  <ul class="landmarks-list">
                    ${selectedEntity.landmarks.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}
                  </ul>
                </div>`
              : ''
          }

          ${renderDetailSection({
            modifier: 'resources',
            icon: '🌱',
            heading: 'Recursos naturales y economía',
            items: selectedEntity.naturalResources,
          })}

          ${renderDetailSection({
            modifier: 'gastronomy',
            icon: '🍲',
            heading: 'Gastronomía típica',
            items: selectedEntity.gastronomy,
            asChips: true,
          })}

          ${renderDetailSection({
            modifier: 'traditions',
            icon: '🎭',
            heading: 'Cultura y tradiciones',
            items: selectedEntity.traditions,
          })}
        </section>
      `
      : '';

  const cardBodyHtml = selectedEntity
    ? `
      <div class="entity-card">
        <div class="entity-card__badges">
          ${selectedEntity.type ? `<span class="badge badge--neutral">${escapeHtml(selectedEntity.type)}</span>` : ''}
          <span class="badge badge--code">${escapeHtml(selectedEntity.isoCode)}</span>
          ${
            exploredSet.has(selectedEntity.id)
              ? '<span class="badge badge--success">✓ Explorado</span>'
              : ''
          }
        </div>

        <div class="entity-card__actions-row">
          <button
            type="button"
            class="btn btn--ghost btn--xs"
            data-action="focus-entity"
            title="Acercar en el mapa"
          >
            🔍 Acercar en el mapa
          </button>
          <button
            type="button"
            class="btn btn--ghost btn--xs ${favoriteSet.has(selectedEntity.id) ? 'is-favorited' : ''}"
            data-action="toggle-favorite"
            aria-pressed="${favoriteSet.has(selectedEntity.id)}"
          >
            ${favoriteSet.has(selectedEntity.id) ? '★ Favorito' : '☆ Guardar'}
          </button>
        </div>

        <section class="basic-facts" aria-label="Ficha básica territorial">
          <div class="fact-tile fact-tile--primary">
            <div class="fact-primary-row">
              <div class="entity-emblems-row">
                ${
                  selectedEntity.flag?.url
                    ? `<div class="entity-flag-box ${isBasicUniversal ? 'entity-flag-box--solo' : ''}" title="${escapeHtml(selectedEntity.flag.alt || 'Bandera')}">
                        <img
                          class="entity-flag-img"
                          src="${escapeHtml(selectedEntity.flag.url)}"
                          alt="${escapeHtml(selectedEntity.flag.alt || `Bandera de ${selectedEntity.name}`)}"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>`
                    : ''
                }
                ${
                  !isBasicUniversal && selectedEntity.coatOfArms?.url
                    ? `<div class="entity-coat-box" title="${escapeHtml(selectedEntity.coatOfArms.alt || 'Escudo')}">
                        <img
                          class="entity-coat-img"
                          src="${escapeHtml(selectedEntity.coatOfArms.url)}"
                          alt="${escapeHtml(selectedEntity.coatOfArms.alt || `Escudo de ${selectedEntity.name}`)}"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>`
                    : ''
                }
              </div>
              <div class="fact-primary-text">
                <span class="fact-tile__label">${escapeHtml(labels.entitySingularCap)}</span>
                <h2 class="fact-tile__value fact-tile__value--hero">${escapeHtml(selectedEntity.name)}</h2>
              </div>
            </div>
            ${
              !isBasicUniversal && (selectedEntity.flag?.description || selectedEntity.coatOfArms?.description)
                ? `<div class="entity-emblem-captions">
                    ${
                      selectedEntity.flag?.description
                        ? `<p class="entity-flag-caption"><strong>Bandera:</strong> ${escapeHtml(
                            selectedEntity.flag.description
                          )}</p>`
                        : ''
                    }
                    ${
                      selectedEntity.coatOfArms?.description
                        ? `<p class="entity-flag-caption"><strong>Escudo:</strong> ${escapeHtml(
                            selectedEntity.coatOfArms.description
                          )}</p>`
                        : ''
                    }
                  </div>`
                : isBasicUniversal && selectedEntity.flag?.wikimediaFile
                ? `<p class="symbol-source-note">Bandera ${escapeHtml(selectedEntity.id)}.svg · Wikimedia Commons</p>`
                : ''
            }
          </div>

          <div class="basic-facts__pair">
            <div class="fact-tile">
              <span class="fact-tile__label">Capital</span>
              <p class="fact-tile__value">${escapeHtml(selectedEntity.capital)}</p>
            </div>
            <div class="fact-tile">
              <span class="fact-tile__label">${escapeHtml(labels.regionLabel)}</span>
              <p class="fact-tile__value fact-tile__region">
                <span class="region-dot" style="background:${escapeHtml(selectedRegion?.color || '#0f4c81')}"></span>
                <span>${escapeHtml(
                  isBasicUniversal
                    ? selectedEntity.locationText || selectedEntity.regionName
                    : selectedEntity.regionName
                )}</span>
              </p>
            </div>
          </div>
        </section>

        ${extraFactsHtml}

        <div class="entity-nav">
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            data-nav-entity="${escapeHtml(prevEntity?.id || '')}"
            ${prevEntity ? '' : 'disabled'}
          >
            ← Anterior
          </button>
          <span class="entity-nav__counter">
            ${currentIndex > -1 ? `${currentIndex + 1} / ${navSource.length}` : `${navSource.length} territorios`}
          </span>
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            data-nav-entity="${escapeHtml(nextEntity?.id || '')}"
            ${nextEntity ? '' : 'disabled'}
          >
            Siguiente →
          </button>
        </div>
      </div>
    `
    : '';

  const directoryHtml = `
    <div class="directory-view">
      ${
        !selectedEntity
          ? `<div class="empty-prompt">
              <div class="empty-prompt__icon" aria-hidden="true">🗺️</div>
              <h2 class="empty-prompt__title">Explora un territorio</h2>
              <p class="empty-prompt__text">
                Haz clic o toca cualquier ${escapeHtml(labels.entitySingular)} en el mapa para abrir su <strong>ficha básica</strong>
                (${escapeHtml(labels.entitySingular)}, capital y ${escapeHtml(labels.regionLabel.toLowerCase())}), o selecciónalo desde el listado:
              </p>
            </div>`
          : ''
      }

      <div class="directory-search">
        <label class="sr-only" for="entity-search-input">${
          isBasicUniversal
            ? 'Buscar país, capital o ubicación'
            : `Buscar ${escapeHtml(labels.entitySingular)}, capital, plato o recurso`
        }</label>
        <input
          id="entity-search-input"
          type="search"
          class="search-input"
          placeholder="${
            isBasicUniversal
              ? 'Buscar país, capital o ubicación...'
              : `Buscar ${escapeHtml(labels.entitySingular)}, capital, plato o recurso...`
          }"
          value="${escapeHtml(searchQuery)}"
          autocomplete="off"
        />
      </div>

      <ul class="entity-list" aria-label="Listado de ${escapeHtml(labels.entityPlural)}">
        ${
          visibleEntities.length > 0
            ? visibleEntities
                .map((entity) => {
                  const region = dataset.regionById.get(entity.regionId);
                  const isSelected = entity.id === selectedId;
                  const isExplored = exploredSet.has(entity.id);
                  const isFav = favoriteSet.has(entity.id);
                  return `
                    <li>
                      <button
                        type="button"
                        class="entity-list__item ${isSelected ? 'is-selected' : ''}"
                        data-pick-entity="${escapeHtml(entity.id)}"
                      >
                        ${
                          entity.flag?.url
                            ? `<img class="entity-list__flag" src="${escapeHtml(entity.flag.url)}" alt="" loading="lazy" decoding="async" />`
                            : ''
                        }
                        ${
                          !isBasicUniversal && entity.coatOfArms?.url
                            ? `<img class="entity-list__coat" src="${escapeHtml(entity.coatOfArms.url)}" alt="" loading="lazy" decoding="async" />`
                            : ''
                        }
                        <span class="region-dot" style="background:${escapeHtml(region?.color || '#0f4c81')}"></span>
                        <span class="entity-list__main">
                          <span class="entity-list__name">${escapeHtml(entity.name)}</span>
                          <span class="entity-list__meta">${escapeHtml(entity.capital)} · ${escapeHtml(
                    entity.regionName.replace(/^Región\s+|^Subregión\s+/i, '')
                  )}</span>
                        </span>
                        <span class="entity-list__status">
                          ${isFav ? '<span class="fav-star" title="Favorito">★</span>' : ''}
                          ${isExplored ? '<span class="explored-check" title="Explorado">✓</span>' : ''}
                        </span>
                      </button>
                    </li>
                  `;
                })
                .join('')
            : '<li class="entity-list__empty">No hay coincidencias para esa búsqueda.</li>'
        }
      </ul>
    </div>
  `;

  container.innerHTML = `
    ${mobileBarHtml}
    <div class="panel-tabs" role="tablist" aria-label="Contenido del panel">
      <button
        type="button"
        role="tab"
        class="panel-tab ${!showDirectory ? 'is-active' : ''}"
        data-panel-tab="card"
        aria-selected="${!showDirectory}"
        ${selectedEntity ? '' : 'disabled'}
      >
        Ficha básica
      </button>
      <button
        type="button"
        role="tab"
        class="panel-tab ${showDirectory ? 'is-active' : ''}"
        data-panel-tab="list"
        aria-selected="${showDirectory}"
      >
        ${escapeHtml(labels.entityPluralCap)} (${visibleEntities.length})
      </button>
    </div>
    <div class="panel-scroll">
      ${showDirectory ? directoryHtml : cardBodyHtml}
    </div>
  `;

  // Bind mobile sheet expand/collapse header
  const sheetBar = container.querySelector('[data-action="toggle-sheet"]');
  if (sheetBar) {
    const toggle = () => onToggleSheet(!isSheetExpanded);
    sheetBar.addEventListener('click', toggle);
    sheetBar.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  }

  // Bind tabs
  container.querySelectorAll('[data-panel-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const nextTab = tabBtn.getAttribute('data-panel-tab');
      if (nextTab === 'card' || nextTab === 'list') {
        onTabChange(nextTab);
      }
    });
  });

  // Bind card actions
  const favBtn = container.querySelector('[data-action="toggle-favorite"]');
  if (favBtn && selectedEntity) {
    favBtn.addEventListener('click', () => onToggleFavorite(selectedEntity.id));
  }

  const focusBtn = container.querySelector('[data-action="focus-entity"]');
  if (focusBtn && selectedEntity) {
    focusBtn.addEventListener('click', () => onFocusEntity(selectedEntity.id));
  }

  container.querySelectorAll('[data-nav-entity]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-nav-entity');
      if (id) onSelectEntity(id);
    });
  });

  // Bind directory items & search
  container.querySelectorAll('[data-pick-entity]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-pick-entity');
      if (id) onSelectEntity(id);
    });
  });

  const searchInput = container.querySelector('#entity-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      const cursorPos = e.target.selectionStart;
      onSearchChange(val);
      // Restore focus & caret position after re-render
      const refreshedInput = container.querySelector('#entity-search-input');
      if (refreshedInput) {
        refreshedInput.focus();
        if (typeof cursorPos === 'number') {
          refreshedInput.setSelectionRange(cursorPos, cursorPos);
        }
      }
    });
  }
}
