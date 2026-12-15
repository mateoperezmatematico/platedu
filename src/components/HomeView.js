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

const UPCOMING_MAPS = [
  {
    id: 'suramerica',
    title: 'América del Sur',
    subtitle: 'Países, capitales y cordilleras suramericanas',
    fileHint: 'src/data/suramerica.json',
  },
  {
    id: 'europa',
    title: 'Europa Política',
    subtitle: 'Estados europeos, capitales y regiones',
    fileHint: 'src/data/europa.json',
  },
  {
    id: 'mundo',
    title: 'Geografía Universal',
    subtitle: 'Continentes, océanos y división política mundial',
    fileHint: 'src/data/mundo.json',
  },
];

/**
 * Render general country overview section on the Home screen when provided by the dataset.
 * @param {object | undefined} overview
 */
function renderCountryOverview(overview) {
  if (!overview) return '';

  const keyFacts = [
    { label: 'Capital federal', value: overview.capital },
    { label: 'Superficie total', value: `${Number(overview.surfaceKm2).toLocaleString('es-VE')} km²` },
    { label: 'Población aprox.', value: overview.populationApprox },
    { label: 'División territorial', value: overview.politicalDivision },
    { label: 'Cumbre más alta', value: overview.highestPeak },
    { label: 'Río principal', value: overview.mainRiver },
    { label: 'Idiomas y moneda', value: `${overview.officialLanguage} · ${overview.currency}` },
    { label: 'Independencia', value: overview.independence },
  ];

  const factsHtml = keyFacts
    .map(
      (fact) => `
        <div class="country-fact-item">
          <span class="country-fact-item__label">${escapeHtml(fact.label)}</span>
          <strong class="country-fact-item__value">${escapeHtml(fact.value)}</strong>
        </div>
      `
    )
    .join('');

  const symbolCards = [overview.nationalFlag, overview.nationalCoat]
    .filter((sym) => sym?.url)
    .map(
      (sym, idx) => `
        <figure class="country-symbol-card">
          <div class="country-symbol-card__frame ${idx === 1 ? 'country-symbol-card__frame--coat' : ''}">
            <img src="${escapeHtml(sym.url)}" alt="${escapeHtml(sym.alt)}" loading="lazy" decoding="async" />
          </div>
          <figcaption class="country-symbol-card__caption">
            <strong>${idx === 0 ? 'Bandera Nacional' : 'Escudo Nacional'}</strong>
            <span>${escapeHtml(sym.caption)}</span>
          </figcaption>
        </figure>
      `
    )
    .join('');

  const natSym = overview.nationalSymbols || {};
  const borders = overview.borders || {};
  const highlights = Array.isArray(overview.highlights) ? overview.highlights : [];

  return `
    <section class="country-overview-card" aria-labelledby="country-overview-heading">
      <div class="country-overview__header">
        <div class="country-overview__intro">
          <span class="eyebrow">Ficha País · Información General</span>
          <h2 id="country-overview-heading" class="section-title">${escapeHtml(overview.officialName)}</h2>
          <p class="country-overview__summary">${escapeHtml(overview.summary)}</p>
        </div>
        ${symbolCards ? `<div class="country-symbols-pair">${symbolCards}</div>` : ''}
      </div>

      <div class="country-facts-grid">${factsHtml}</div>

      <div class="country-pillars-grid">
        <article class="country-pillar-card country-pillar-card--symbols">
          <h3 class="country-pillar-card__title">🌺 Símbolos Patrios y Naturales</h3>
          <ul class="country-pillar-list">
            <li><strong>Himno Nacional:</strong> ${escapeHtml(natSym.anthem)}</li>
            <li><strong>Árbol Nacional:</strong> ${escapeHtml(natSym.tree)}</li>
            <li><strong>Flor Nacional:</strong> ${escapeHtml(natSym.flower)}</li>
            <li><strong>Ave Nacional:</strong> ${escapeHtml(natSym.bird)}</li>
          </ul>
        </article>

        <article class="country-pillar-card country-pillar-card--borders">
          <h3 class="country-pillar-card__title">🧭 Límites Geográficos</h3>
          <ul class="country-pillar-list">
            <li><strong>Norte:</strong> ${escapeHtml(borders.north)}</li>
            <li><strong>Sur:</strong> ${escapeHtml(borders.south)}</li>
            <li><strong>Este:</strong> ${escapeHtml(borders.east)}</li>
            <li><strong>Oeste:</strong> ${escapeHtml(borders.west)}</li>
          </ul>
        </article>

        <article class="country-pillar-card country-pillar-card--highlights">
          <h3 class="country-pillar-card__title">🌎 Clima y Megadiversidad</h3>
          <p class="country-pillar-card__lead">${escapeHtml(overview.climateOverview)}</p>
          <ul class="country-pillar-list">
            ${highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
          </ul>
        </article>
      </div>
    </section>
  `;
}

/**
 * Render the clean Home screen with local progress summary and map catalog.
 * @param {HTMLElement} container
 * @param {{
 *   dataset: object,
 *   progress: object,
 *   pwaState?: { isInstalled: boolean, canPrompt: boolean, isIos: boolean },
 *   onOpenExplorer: (entityId?: string | null) => void,
 *   onOpenQuiz: () => void,
 *   onResetProgress: () => void,
 *   onInstallApp?: () => Promise<{ outcome: string }>,
 * }} options
 */
export function renderHomeView(
  container,
  { dataset, progress, pwaState, onOpenExplorer, onOpenQuiz, onResetProgress, onInstallApp }
) {
  const totalEntities = dataset.entities.length;
  const exploredSet = new Set(progress.exploredIds);
  const exploredCount = dataset.entities.filter((e) => exploredSet.has(e.id)).length;
  const progressPct = totalEntities > 0 ? Math.round((exploredCount / totalEntities) * 100) : 0;

  const discoveredRegions = new Set(
    dataset.entities.filter((e) => exploredSet.has(e.id)).map((e) => e.regionId)
  ).size;

  const lastEntity = progress.lastSelectedId ? dataset.entityById.get(progress.lastSelectedId) : null;
  const quizStats = progress.quizStats || { gamesPlayed: 0, bestScorePct: 0, bestStreak: 0 };
  const hasAnyProgress =
    exploredCount > 0 || progress.favorites.length > 0 || quizStats.gamesPlayed > 0;

  const miniSvgPaths = dataset.entities
    .map((entity) => {
      const region = dataset.regionById.get(entity.regionId);
      const isExplored = exploredSet.has(entity.id);
      const fill = isExplored ? region?.color || '#0f4c81' : '#cbd5e1';
      return `<path d="${entity.svgPath}" fill="${fill}" fill-opacity="${isExplored ? '0.85' : '0.65'}" stroke="#ffffff" stroke-width="1.2" vector-effect="non-scaling-stroke"></path>`;
    })
    .join('');

  const upcomingCardsHtml = UPCOMING_MAPS.map(
    (item) => `
      <article class="catalog-card catalog-card--upcoming" aria-disabled="true">
        <div class="catalog-card__top">
          <span class="badge badge--muted">Próximamente · Fase 3</span>
          <code class="file-chip">${escapeHtml(item.fileHint)}</code>
        </div>
        <h3 class="catalog-card__title">${escapeHtml(item.title)}</h3>
        <p class="catalog-card__desc">${escapeHtml(item.subtitle)}</p>
      </article>
    `
  ).join('');

  container.innerHTML = `
    <div class="home-shell">
      <header class="home-header">
        <div class="brand">
          <span class="brand__mark" aria-hidden="true">
            <img src="./src/assets/icons/platedu-icon.webp" alt="PlatEdu Geo" class="brand__icon-img" decoding="async" />
          </span>
          <div>
            <span class="brand__name">PlatEdu Geo</span>
            <span class="brand__tag">Atlas Educativo</span>
          </div>
        </div>
        <div class="header-actions" style="display:flex;align-items:center;gap:0.65rem;flex-wrap:wrap;">
          ${
            pwaState?.isInstalled
              ? '<span class="pill pill--installed">✓ App instalada</span>'
              : `<button type="button" class="btn btn--install btn--sm" data-action="install-pwa">
                  <span aria-hidden="true">📲</span>
                  <span>Instalar App</span>
                </button>`
          }
          <span class="pill pill--safe">Sin cuenta · Progreso local</span>
        </div>
      </header>

      <div class="pwa-tip" data-pwa-tip hidden role="status" aria-live="polite">
        <span class="pwa-tip__text" data-pwa-tip-text></span>
        <button type="button" class="pwa-tip__close" data-action="dismiss-pwa-tip" aria-label="Cerrar aviso">✕</button>
      </div>

      <main class="home-main">
        <section class="hero-card">
          <div class="hero-card__content">
            <span class="eyebrow">Geografía Nacional · Modo Explorador</span>
            <h1 class="hero-card__title">Explora la geografía de Venezuela</h1>
            <p class="hero-card__subtitle">
              Recorre el mapa interactivo de los <strong>23 estados</strong>, el <strong>Distrito Capital</strong>
              y las <strong>Dependencias Federales</strong>. Consulta estado, capital, región, clima, recursos
              naturales, gastronomía típica y tradiciones directamente desde tu navegador.
            </p>
            <div class="hero-card__actions">
              <button type="button" class="btn btn--primary btn--lg" data-action="start-explorer">
                <span>Explorar Mapa de Venezuela</span>
                <span aria-hidden="true">→</span>
              </button>
              <button type="button" class="btn btn--secondary btn--lg" data-action="open-quiz">
                <span>🎯 Jugar Quizes de Geografía</span>
              </button>
          
              ${
                lastEntity
                  ? `<button type="button" class="btn btn--surface btn--lg" data-action="resume-explorer">
                      Continuar en ${escapeHtml(lastEntity.name)}
                    </button>`
                  : ''
              }
            </div>
          </div>

          <div class="hero-card__preview" aria-hidden="true">
            <div class="hero-preview-frame" data-action="start-explorer" title="Abrir mapa interactivo">
              <svg viewBox="${escapeHtml(dataset.mapConfig.viewBox)}" class="hero-preview-svg">
                ${miniSvgPaths}
              </svg>
              <span class="hero-preview-caption">${exploredCount} de ${totalEntities} territorios descubiertos</span>
            </div>
          </div>
        </section>

        ${renderCountryOverview(dataset.countryOverview)}

        <section class="progress-card" aria-labelledby="progress-heading">
          <div class="progress-card__header">
            <div>
              <h2 id="progress-heading" class="section-title">Tu progreso en este dispositivo</h2>
              <p class="section-subtitle">
                Guardado automáticamente en <code>localStorage</code> sin necesidad de iniciar sesión.
              </p>
            </div>
            <div class="reset-control">
              <button
                type="button"
                class="btn btn--ghost btn--sm"
                data-action="reset-progress"
                ${hasAnyProgress ? '' : 'disabled'}
              >
                Reiniciar progreso
              </button>
            </div>
          </div>

          <div class="progress-meter">
            <div class="progress-meter__labels">
              <span><strong>${exploredCount}</strong> de <strong>${totalEntities}</strong> entidades exploradas</span>
              <span class="progress-meter__pct">${progressPct}%</span>
            </div>
            <div
              class="progress-bar"
              role="progressbar"
              aria-valuenow="${progressPct}"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div class="progress-bar__fill" style="width: ${progressPct}%"></div>
            </div>
          </div>

          <div class="stats-grid">
            <div class="stat-box">
              <span class="stat-box__label">Regiones visitadas</span>
              <span class="stat-box__value">${discoveredRegions} <small>/ ${dataset.regions.length}</small></span>
            </div>
            <div class="stat-box">
              <span class="stat-box__label">Favoritos</span>
              <span class="stat-box__value">★ ${progress.favorites.length}</span>
            </div>
            <div class="stat-box">
              <span class="stat-box__label">Quizes jugados</span>
              <span class="stat-box__value">${quizStats.gamesPlayed}</span>
            </div>
            <div class="stat-box">
              <span class="stat-box__label">Mejor puntaje Quiz</span>
              <span class="stat-box__value">${quizStats.bestScorePct}%</span>
            </div>
            <div class="stat-box">
              <span class="stat-box__label">Última consulta</span>
              <span class="stat-box__value stat-box__value--text">
                ${lastEntity ? escapeHtml(lastEntity.name) : 'Aún sin explorar'}
              </span>
            </div>
          </div>
        </section>

        <section class="catalog-section" aria-labelledby="catalog-heading">
          <div class="catalog-section__header">
            <div>
              <h2 id="catalog-heading" class="section-title">Módulos de Mapas</h2>
              <p class="section-subtitle">
                Motor desacoplado de datos: cada mapa carga su propio archivo JSON desde <code>src/data/</code>.
              </p>
            </div>
          </div>

          <div class="catalog-grid">
            <article class="catalog-card catalog-card--active">
              <div class="catalog-card__top">
                <span class="badge badge--success">Disponible</span>
                <code class="file-chip">src/data/venezuela.json</code>
              </div>
              <h3 class="catalog-card__title">${escapeHtml(dataset.title)}</h3>
              <p class="catalog-card__desc">${escapeHtml(dataset.subtitle)} · ${dataset.regions.length} regiones.</p>
              <div class="catalog-card__footer catalog-card__footer--split">
                <button type="button" class="btn btn--primary btn--sm" data-action="start-explorer">
                  Explorador
                </button>
                <button type="button" class="btn btn--secondary btn--sm" data-action="open-quiz">
                  🎯 Quizes
                </button>
              </div>
            </article>
            ${upcomingCardsHtml}
          </div>
        </section>
      </main>
    </div>
  `;

  container.querySelectorAll('[data-action="start-explorer"]').forEach((el) => {
    el.addEventListener('click', () => onOpenExplorer(null));
  });

  container.querySelectorAll('[data-action="open-quiz"]').forEach((el) => {
    el.addEventListener('click', () => onOpenQuiz());
  });

  const resumeBtn = container.querySelector('[data-action="resume-explorer"]');
  if (resumeBtn && lastEntity) {
    resumeBtn.addEventListener('click', () => onOpenExplorer(lastEntity.id));
  }

  const installBtn = container.querySelector('[data-action="install-pwa"]');
  const pwaTip = container.querySelector('[data-pwa-tip]');
  const pwaTipText = container.querySelector('[data-pwa-tip-text]');
  const dismissTipBtn = container.querySelector('[data-action="dismiss-pwa-tip"]');

  if (dismissTipBtn && pwaTip) {
    dismissTipBtn.addEventListener('click', () => {
      pwaTip.hidden = true;
    });
  }

  if (installBtn && onInstallApp) {
    installBtn.addEventListener('click', async () => {
      const result = await onInstallApp();
      if (!pwaTip || !pwaTipText) return;

      if (result?.outcome === 'ios-instructions') {
        pwaTipText.innerHTML =
          'En iPhone o iPad: toca el botón <strong>Compartir</strong> y elige <strong>«Añadir a pantalla de inicio»</strong> para instalar PlatEdu Geo.';
        pwaTip.hidden = false;
      } else if (result?.outcome === 'manual-instructions') {
        pwaTipText.innerHTML =
          'En Chrome o Edge: abre el menú del navegador (arriba a la derecha) o busca el ícono de <strong>Instalar PlatEdu Geo</strong> en la barra de direcciones.';
        pwaTip.hidden = false;
      } else {
        pwaTip.hidden = true;
      }
    });
  }

  const resetBtn = container.querySelector('[data-action="reset-progress"]');
  if (resetBtn) {
    let awaitingConfirm = false;
    let confirmTimer = null;

    resetBtn.addEventListener('click', () => {
      if (!awaitingConfirm) {
        awaitingConfirm = true;
        resetBtn.textContent = '¿Confirmar reinicio?';
        resetBtn.classList.add('btn--danger-outline');
        confirmTimer = window.setTimeout(() => {
          awaitingConfirm = false;
          resetBtn.textContent = 'Reiniciar progreso';
          resetBtn.classList.remove('btn--danger-outline');
        }, 3500);
        return;
      }

      if (confirmTimer) {
        window.clearTimeout(confirmTimer);
      }
      onResetProgress();
    });
  }
}
