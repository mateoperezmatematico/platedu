const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Parse an SVG viewBox string into numeric coordinates.
 * @param {string} viewBoxStr
 */
function parseViewBox(viewBoxStr) {
  const parts = String(viewBoxStr || '0 0 1000 877')
    .trim()
    .split(/\s+/)
    .map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) {
    return { x: 0, y: 0, w: 1000, h: 877 };
  }
  return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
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

/**
 * Create and mount the interactive SVG map engine once, returning an updater controller.
 * @param {HTMLElement} container
 * @param {{
 *   dataset: object,
 *   onSelectEntity: (entityId: string) => void,
 *   onFilterRegion: (regionId: string) => void,
 * }} options
 */
export function createMapCanvas(
  container,
  { dataset, mode = 'explorer', onSelectEntity, onFilterRegion = () => {} }
) {
  const isQuizLocate = mode === 'quiz-locate';
  const baseBox = parseViewBox(dataset.mapConfig.viewBox);
  let viewBox = { ...baseBox };
  let currentState = {
    selectedId: null,
    exploredSet: new Set(),
    favoriteSet: new Set(),
    activeRegionId: 'all',
    colorMode: 'region',
    quizCorrectId: null,
    quizWrongId: null,
  };

  let legendOpen = false;

  const quickEntities = dataset.entities.filter((e) => e.quickAccess);

  container.innerHTML = `
    <div class="map-stage ${isQuizLocate ? 'map-stage--quiz' : ''}">
      ${
        isQuizLocate
          ? ''
          : `<div class="map-toolbar-top">
              <div class="segmented" role="group" aria-label="Modo de color del mapa">
                <button type="button" class="segmented__btn is-active" data-color-mode="region">
                  Por región
                </button>
                <button type="button" class="segmented__btn" data-color-mode="progress">
                  Por progreso
                </button>
              </div>

              <button
                type="button"
                class="btn btn--surface btn--sm legend-toggle-btn"
                data-action="toggle-legend"
                aria-expanded="false"
              >
                <span class="legend-dot-stack" aria-hidden="true">
                  <i style="background:#2563eb"></i>
                  <i style="background:#16a34a"></i>
                  <i style="background:#e11d48"></i>
                </span>
                <span>Regiones</span>
              </button>
            </div>`
      }

      <div class="map-zoom-controls" role="group" aria-label="Controles de zoom del mapa">
        <button type="button" class="zoom-btn" data-zoom="in" aria-label="Acercar mapa" title="Acercar">+</button>
        <button type="button" class="zoom-btn" data-zoom="out" aria-label="Alejar mapa" title="Alejar">−</button>
        <button type="button" class="zoom-btn zoom-btn--reset" data-zoom="reset" aria-label="Restablecer vista" title="Restablecer vista">⟲</button>
      </div>

      <div class="map-legend-popover" hidden>
        <div class="map-legend-popover__header">
          <span>Regiones político-administrativas</span>
          <button type="button" class="icon-close-btn" data-action="close-legend" aria-label="Cerrar leyenda">✕</button>
        </div>
        <div class="map-legend-list"></div>
      </div>

      <div class="map-canvas-viewport"></div>

      ${
        quickEntities.length > 0
          ? `<div class="map-quick-bar" aria-label="Acceso rápido a territorios pequeños e insulares">
              <span class="map-quick-bar__label">Acceso rápido:</span>
              <div class="map-quick-bar__chips">
                ${quickEntities
                  .map(
                    (e) =>
                      `<button type="button" class="quick-chip" data-quick-entity="${escapeHtml(e.id)}">${escapeHtml(
                        e.name
                      )}</button>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div class="map-tooltip" role="tooltip" hidden></div>

      <div class="map-attribution">
        ${escapeHtml(dataset.mapConfig.attribution || '')}
      </div>
    </div>
  `;

  const stageEl = container.querySelector('.map-stage');
  const viewportEl = container.querySelector('.map-canvas-viewport');
  const tooltipEl = container.querySelector('.map-tooltip');
  const legendPopover = container.querySelector('.map-legend-popover');
  const legendListEl = container.querySelector('.map-legend-list');
  const legendToggleBtn = container.querySelector('[data-action="toggle-legend"]');
  const closeLegendBtn = container.querySelector('[data-action="close-legend"]');

  // Build SVG element with static geometry once for instant interactions
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.classList.add('map-svg');
  svg.setAttribute('viewBox', `${baseBox.x} ${baseBox.y} ${baseBox.w} ${baseBox.h}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Mapa interactivo: ${dataset.title}`);

  // Subtle decorative graticule grid
  const gridGroup = document.createElementNS(SVG_NS, 'g');
  gridGroup.classList.add('map-grid');
  gridGroup.setAttribute('aria-hidden', 'true');
  for (let gx = 150; gx < baseBox.w; gx += 175) {
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', String(gx));
    line.setAttribute('y1', '0');
    line.setAttribute('x2', String(gx));
    line.setAttribute('y2', String(baseBox.h));
    gridGroup.appendChild(line);
  }
  for (let gy = 140; gy < baseBox.h; gy += 175) {
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', '0');
    line.setAttribute('y1', String(gy));
    line.setAttribute('x2', String(baseBox.w));
    line.setAttribute('y2', String(gy));
    gridGroup.appendChild(line);
  }
  svg.appendChild(gridGroup);

  const featuresGroup = document.createElementNS(SVG_NS, 'g');
  featuresGroup.classList.add('map-features');
  svg.appendChild(featuresGroup);

  const overlayGroup = document.createElementNS(SVG_NS, 'g');
  overlayGroup.classList.add('map-overlay');
  overlayGroup.setAttribute('pointer-events', 'none');
  svg.appendChild(overlayGroup);

  const selectedOutline = document.createElementNS(SVG_NS, 'path');
  selectedOutline.classList.add('map-selected-outline');
  selectedOutline.setAttribute('vector-effect', 'non-scaling-stroke');
  selectedOutline.setAttribute('hidden', '');
  overlayGroup.appendChild(selectedOutline);

  const pinGroup = document.createElementNS(SVG_NS, 'g');
  pinGroup.classList.add('map-pin');
  pinGroup.setAttribute('hidden', '');

  const pinRing = document.createElementNS(SVG_NS, 'circle');
  pinRing.classList.add('map-pin__ring');
  pinRing.setAttribute('r', '15');

  const pinDot = document.createElementNS(SVG_NS, 'circle');
  pinDot.classList.add('map-pin__dot');
  pinDot.setAttribute('r', '6');

  pinGroup.appendChild(pinRing);
  pinGroup.appendChild(pinDot);
  overlayGroup.appendChild(pinGroup);

  const pathElements = new Map();

  for (const entity of dataset.entities) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', entity.svgPath);
    path.setAttribute('data-entity-id', entity.id);
    path.setAttribute('tabindex', '0');
    path.setAttribute('role', 'button');
    path.setAttribute(
      'aria-label',
      isQuizLocate
        ? 'Territorio del mapa'
        : `${entity.name}, capital ${entity.capital}, ${entity.regionName}`
    );
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    path.classList.add('map-entity');
    featuresGroup.appendChild(path);
    pathElements.set(entity.id, path);
  }

  viewportEl.appendChild(svg);

  function applyViewBox() {
    svg.setAttribute(
      'viewBox',
      `${viewBox.x.toFixed(2)} ${viewBox.y.toFixed(2)} ${viewBox.w.toFixed(2)} ${viewBox.h.toFixed(2)}`
    );
    const scaleFactor = baseBox.w / viewBox.w;
    const pinScale = Math.max(0.35, 1 / Math.sqrt(scaleFactor));
    pinRing.setAttribute('r', (15 * pinScale).toFixed(1));
    pinDot.setAttribute('r', (6 * pinScale).toFixed(1));
  }

  function clampViewBox(next) {
    const minW = baseBox.w / 6;
    const maxW = baseBox.w;
    const w = Math.min(maxW, Math.max(minW, next.w));
    const h = w * (baseBox.h / baseBox.w);
    const padX = baseBox.w * 0.12;
    const padY = baseBox.h * 0.12;
    const minX = baseBox.x - padX;
    const maxX = baseBox.x + baseBox.w + padX - w;
    const minY = baseBox.y - padY;
    const maxY = baseBox.y + baseBox.h + padY - h;

    return {
      w,
      h,
      x: Math.min(Math.max(next.x, minX), maxX),
      y: Math.min(Math.max(next.y, minY), maxY),
    };
  }

  function zoomAt(factor, focalX, focalY) {
    const nextW = viewBox.w * factor;
    const clampedW = Math.min(baseBox.w, Math.max(baseBox.w / 6, nextW));
    const clampedH = clampedW * (baseBox.h / baseBox.w);
    const ratioX = (focalX - viewBox.x) / viewBox.w;
    const ratioY = (focalY - viewBox.y) / viewBox.h;

    viewBox = clampViewBox({
      x: focalX - ratioX * clampedW,
      y: focalY - ratioY * clampedH,
      w: clampedW,
      h: clampedH,
    });
    applyViewBox();
  }

  function resetView() {
    viewBox = { ...baseBox };
    applyViewBox();
  }

  function focusOnPoint(x, y, zoomLevel = 2.8) {
    const w = baseBox.w / zoomLevel;
    const h = w * (baseBox.h / baseBox.w);
    viewBox = clampViewBox({
      x: x - w / 2,
      y: y - h / 2,
      w,
      h,
    });
    applyViewBox();
  }

  // Pointer drag-to-pan without breaking click selection
  let dragPointerId = null;
  let dragStartClient = null;
  let dragStartBox = null;
  let dragStartSvgRect = null;
  let suppressNextClick = false;
  let cachedStageRect = null;
  let hoveredEntityId = null;
  let hoveredExplored = false;

  function handleResize() {
    cachedStageRect = null;
  }

  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragPointerId = e.pointerId;
    dragStartClient = { x: e.clientX, y: e.clientY };
    dragStartBox = { ...viewBox };
    dragStartSvgRect = svg.getBoundingClientRect();
    suppressNextClick = false;
  });

  function handleWindowPointerMove(e) {
    if (dragPointerId !== e.pointerId || !dragStartClient || !dragStartBox) return;

    const dxPx = e.clientX - dragStartClient.x;
    const dyPx = e.clientY - dragStartClient.y;

    if (!suppressNextClick && Math.hypot(dxPx, dyPx) > 6) {
      suppressNextClick = true;
      svg.classList.add('is-dragging');
      hoveredEntityId = null;
      tooltipEl.hidden = true;
    }

    if (suppressNextClick) {
      const rect = dragStartSvgRect || svg.getBoundingClientRect();
      const pxPerUnit = Math.min(rect.width / dragStartBox.w, rect.height / dragStartBox.h);
      if (pxPerUnit > 0) {
        viewBox = clampViewBox({
          x: dragStartBox.x - dxPx / pxPerUnit,
          y: dragStartBox.y - dyPx / pxPerUnit,
          w: dragStartBox.w,
          h: dragStartBox.h,
        });
        applyViewBox();
      }
    }
  }

  function endDrag(e) {
    if (dragPointerId !== e.pointerId) return;
    dragPointerId = null;
    dragStartClient = null;
    dragStartBox = null;
    dragStartSvgRect = null;
    svg.classList.remove('is-dragging');
    if (suppressNextClick) {
      window.setTimeout(() => {
        suppressNextClick = false;
      }, 60);
    }
  }

  window.addEventListener('pointermove', handleWindowPointerMove);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', handleResize);

  // Wheel zoom centered at pointer
  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const pxPerUnit = Math.min(rect.width / viewBox.w, rect.height / viewBox.h);
      const renderedW = viewBox.w * pxPerUnit;
      const renderedH = viewBox.h * pxPerUnit;
      const offsetX = rect.left + (rect.width - renderedW) / 2;
      const offsetY = rect.top + (rect.height - renderedH) / 2;

      const focalX = viewBox.x + (e.clientX - offsetX) / pxPerUnit;
      const focalY = viewBox.y + (e.clientY - offsetY) / pxPerUnit;
      const factor = e.deltaY < 0 ? 0.8 : 1.25;
      zoomAt(factor, focalX, focalY);
    },
    { passive: false }
  );

  // Selection via click or keyboard on SVG paths
  featuresGroup.addEventListener('click', (e) => {
    if (suppressNextClick) return;
    const target = e.target.closest('[data-entity-id]');
    if (!target) return;
    onSelectEntity(target.getAttribute('data-entity-id'));
  });

  featuresGroup.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const target = e.target.closest('[data-entity-id]');
    if (!target) return;
    e.preventDefault();
    onSelectEntity(target.getAttribute('data-entity-id'));
  });

  // Hover tooltip on desktop mouse (disabled in quiz-locate mode to avoid spoilers)
  featuresGroup.addEventListener('pointerenter', () => {
    cachedStageRect = stageEl.getBoundingClientRect();
  });

  featuresGroup.addEventListener('pointermove', (e) => {
    if (isQuizLocate || e.pointerType !== 'mouse' || suppressNextClick) {
      hoveredEntityId = null;
      tooltipEl.hidden = true;
      return;
    }
    const target = e.target.closest('[data-entity-id]');
    if (!target) {
      hoveredEntityId = null;
      tooltipEl.hidden = true;
      return;
    }
    const entityId = target.getAttribute('data-entity-id');
    const entity = dataset.entityById.get(entityId);
    if (!entity) return;

    const isExplored = currentState.exploredSet.has(entity.id);
    if (entity.id !== hoveredEntityId || isExplored !== hoveredExplored) {
      hoveredEntityId = entity.id;
      hoveredExplored = isExplored;
      const region = dataset.regionById.get(entity.regionId);
      tooltipEl.innerHTML = `
        <div class="map-tooltip__title">
          ${
            entity.flag?.url
              ? `<img class="map-tooltip__flag" src="${escapeHtml(entity.flag.url)}" alt="" decoding="async" />`
              : `<span class="region-dot" style="background:${escapeHtml(region?.color || '#0f4c81')}"></span>`
          }
          <strong>${escapeHtml(entity.name)}</strong>
        </div>
        <div class="map-tooltip__meta">Capital: ${escapeHtml(entity.capital)}</div>
        <div class="map-tooltip__region">${escapeHtml(entity.regionName)}${isExplored ? ' · ✓ Explorado' : ''}</div>
      `;
    }

    const stageRect = cachedStageRect || (cachedStageRect = stageEl.getBoundingClientRect());
    const x = Math.min(stageRect.width - 220, Math.max(12, e.clientX - stageRect.left + 14));
    const y = Math.min(stageRect.height - 92, Math.max(12, e.clientY - stageRect.top - 12));
    tooltipEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    tooltipEl.hidden = false;
  });

  featuresGroup.addEventListener('pointerleave', () => {
    hoveredEntityId = null;
    tooltipEl.hidden = true;
  });

  // Zoom button handlers
  container.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-zoom');
      const cx = viewBox.x + viewBox.w / 2;
      const cy = viewBox.y + viewBox.h / 2;
      if (action === 'in') zoomAt(0.72, cx, cy);
      else if (action === 'out') zoomAt(1.38, cx, cy);
      else resetView();
    });
  });

  // Color mode toggle
  container.querySelectorAll('[data-color-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-color-mode');
      if (mode === currentState.colorMode) return;
      currentState.colorMode = mode;
      container.querySelectorAll('[data-color-mode]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-color-mode') === mode);
      });
      renderEntityStyles();
    });
  });

  // Quick access pills
  container.querySelectorAll('[data-quick-entity]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const entityId = btn.getAttribute('data-quick-entity');
      onSelectEntity(entityId);
    });
  });

  // Region legend popover
  function renderLegend() {
    const items = [
      `<button type="button" class="legend-item ${
        currentState.activeRegionId === 'all' ? 'is-active' : ''
      }" data-legend-region="all">
        <span class="region-dot" style="background:#64748b"></span>
        <span>Todas (${dataset.entities.length})</span>
      </button>`,
      ...dataset.regions.map((region) => {
        const count = (dataset.entitiesByRegion.get(region.id) || []).length;
        const isActive = currentState.activeRegionId === region.id;
        return `
          <button type="button" class="legend-item ${isActive ? 'is-active' : ''}" data-legend-region="${escapeHtml(
          region.id
        )}">
            <span class="region-dot" style="background:${escapeHtml(region.color)}"></span>
            <span>${escapeHtml(region.name.replace(/^Región\s+|^Subregión\s+/i, ''))} (${count})</span>
          </button>
        `;
      }),
    ].join('');

    legendListEl.innerHTML = items;
    legendListEl.querySelectorAll('[data-legend-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onFilterRegion(btn.getAttribute('data-legend-region'));
      });
    });
  }

  function setLegendOpen(open) {
    if (!legendToggleBtn || !legendPopover) return;
    legendOpen = open;
    legendPopover.hidden = !open;
    legendToggleBtn.setAttribute('aria-expanded', String(open));
    legendToggleBtn.classList.toggle('is-active', open);
  }

  legendToggleBtn?.addEventListener('click', () => setLegendOpen(!legendOpen));
  closeLegendBtn?.addEventListener('click', () => setLegendOpen(false));

  function renderEntityStyles() {
    for (const entity of dataset.entities) {
      const path = pathElements.get(entity.id);
      if (!path) continue;

      const region = dataset.regionById.get(entity.regionId);
      const isSelected = entity.id === currentState.selectedId;
      const isExplored = currentState.exploredSet.has(entity.id);
      const isQuizCorrect = isQuizLocate && entity.id === currentState.quizCorrectId;
      const isQuizWrong = isQuizLocate && entity.id === currentState.quizWrongId;
      const matchesFilter =
        currentState.activeRegionId === 'all' || entity.regionId === currentState.activeRegionId;

      let fill = '#cbd5e1';
      let fillOpacity = matchesFilter ? '0.78' : '0.22';

      if (isQuizLocate) {
        if (isQuizCorrect) {
          fill = '#10b981';
          fillOpacity = '0.94';
        } else if (isQuizWrong) {
          fill = '#ef4444';
          fillOpacity = '0.9';
        } else {
          fill = '#cbd5e1';
          fillOpacity = '0.88';
        }
      } else if (currentState.colorMode === 'region') {
        fill = region?.color || '#3b82f6';
        fillOpacity = isSelected ? '0.95' : matchesFilter ? '0.74' : '0.2';
      } else {
        fill = isExplored ? '#10b981' : '#cbd5e1';
        fillOpacity = isSelected ? '0.96' : matchesFilter ? (isExplored ? '0.84' : '0.68') : '0.2';
      }

      path.setAttribute('fill', fill);
      path.setAttribute('fill-opacity', fillOpacity);
      path.classList.toggle('is-selected', isSelected);
      path.classList.toggle('is-explored', isExplored);
      path.classList.toggle('is-dimmed', !isQuizLocate && !matchesFilter);
    }

    // Quick chip active states
    container.querySelectorAll('[data-quick-entity]').forEach((chip) => {
      const id = chip.getAttribute('data-quick-entity');
      chip.classList.toggle('is-active', id === currentState.selectedId);
      chip.classList.toggle('is-explored', !isQuizLocate && currentState.exploredSet.has(id));
      chip.classList.toggle('is-correct', isQuizLocate && id === currentState.quizCorrectId);
      chip.classList.toggle('is-wrong', isQuizLocate && id === currentState.quizWrongId);
    });

    // Update top selection overlay & pulsing pin
    const highlightId = isQuizLocate ? currentState.quizCorrectId : currentState.selectedId;
    const highlightEntity = highlightId ? dataset.entityById.get(highlightId) : null;
    if (highlightEntity) {
      selectedOutline.setAttribute('d', highlightEntity.svgPath);
      selectedOutline.removeAttribute('hidden');

      pinGroup.setAttribute(
        'transform',
        `translate(${highlightEntity.labelPoint.x}, ${highlightEntity.labelPoint.y})`
      );
      pinGroup.removeAttribute('hidden');
    } else {
      selectedOutline.setAttribute('hidden', '');
      pinGroup.setAttribute('hidden', '');
    }

    if (!isQuizLocate) {
      renderLegend();
    }
  }

  return {
    update({ selectedId, exploredIds, favorites, activeRegionId, quizCorrectId, quizWrongId }) {
      currentState = {
        ...currentState,
        selectedId: selectedId || null,
        exploredSet: new Set(exploredIds || []),
        favoriteSet: new Set(favorites || []),
        activeRegionId: activeRegionId || 'all',
        quizCorrectId: quizCorrectId || null,
        quizWrongId: quizWrongId || null,
      };
      renderEntityStyles();
    },
    focusEntity(entityId) {
      const entity = dataset.entityById.get(entityId);
      if (!entity) return;
      const zoomLevel = entity.quickAccess ? 4.2 : 2.4;
      focusOnPoint(entity.labelPoint.x, entity.labelPoint.y, zoomLevel);
    },
    resetView,
    destroy() {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('resize', handleResize);
    },
  };
}
