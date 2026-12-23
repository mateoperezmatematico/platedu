import { createMapCanvas } from './MapCanvas.js';
import { getMapUiLabels } from '../data/catalog.js';

const QUIZ_LENGTH = 10;

function getQuizModes(labels) {
  const unit = labels.entitySingular;
  const reg = labels.regionLabel.toLowerCase();
  const regCap =
    labels.regionLabelPlural.charAt(0).toUpperCase() + labels.regionLabelPlural.slice(1);
  return [
    {
      id: 'map-locate',
      icon: '📍',
      title: 'Ubica en el Mapa',
      description: `Encuentra cada ${unit} directamente sobre el mapa mudo interactivo.`,
      badge: 'Mapa SVG',
    },
    {
      id: 'capitals',
      icon: '🏛️',
      title: 'Capitales',
      description: `Pon a prueba tu memoria identificando la capital oficial de cada ${unit}.`,
      badge: 'Opción múltiple',
    },
    {
      id: 'flags',
      icon: '🏳️',
      title: 'Banderas',
      description: `Observa los símbolos y colores de cada bandera e identifica a qué ${unit} pertenece.`,
      badge: 'Vexilología',
    },
    {
      id: 'coats',
      icon: '🛡️',
      title: labels.coatQuizTitle,
      description: `Observa el escudo de armas y su heráldica e identifica a qué ${unit} pertenece.`,
      badge: 'Heráldica',
    },
    {
      id: 'regions',
      icon: '🧭',
      title: regCap,
      description: `Clasifica cada ${unit} según su ${reg} geográfica o político-administrativa.`,
      badge: 'Geografía regional',
    },
    {
      id: 'gastronomy',
      icon: '🍲',
      title: 'Gastronomía Típica',
      description: `Identifica a qué ${unit} pertenecen sus platos, bebidas y dulces tradicionales.`,
      badge: 'Cultura culinaria',
    },
    {
      id: 'resources',
      icon: '⛏️',
      title: 'Recursos y Cultura',
      description: `Reconoce cada ${unit} por sus recursos naturales, producción económica y tradiciones.`,
      badge: 'Economía y patrimonio',
    },
    {
      id: 'mixed',
      icon: '🎲',
      title: 'Reto Mixto',
      description:
        labels.regionLabel === 'Ubicación'
          ? 'Combinación aleatoria de capitales, banderas y ubicación por subregiones.'
          : 'Combinación aleatoria de capitales, banderas, escudos, regiones, gastronomía y recursos.',
      badge: 'Variado',
    },
  ];
}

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
 * Return a new shuffled copy of an array (Fisher-Yates).
 * @template T
 * @param {T[]} items
 * @returns {T[]}
 */
function shuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const MODE_FILTERS = {
  flags: (e) => Boolean(e.flag?.url),
  coats: (e) => Boolean(e.coatOfArms?.url),
  gastronomy: (e) => Array.isArray(e.gastronomy) && e.gastronomy.length > 0,
  resources: (e) => Array.isArray(e.naturalResources) && e.naturalResources.length > 0,
};

/**
 * Filter entities eligible for a given quiz mode.
 * @param {object} dataset
 * @param {string} mode
 */
function getPoolForMode(dataset, mode) {
  const predicate = MODE_FILTERS[mode];
  return predicate ? dataset.entities.filter(predicate) : dataset.entities;
}

/**
 * Build four shuffled entity-name options with the target entity marked correct.
 * @param {object} dataset
 * @param {object} target
 */
function buildEntityNameOptions(dataset, target) {
  const distractors = shuffle(dataset.entities.filter((e) => e.id !== target.id))
    .slice(0, 3)
    .map((e) => ({ value: e.id, label: e.name, isCorrect: false }));

  return shuffle([
    { value: target.id, label: target.name, isCorrect: true },
    ...distractors,
  ]);
}

/**
 * Build a set of quiz questions dynamically from any map dataset.
 * @param {object} dataset
 * @param {string} mode
 */
function buildQuestions(dataset, mode, labels) {
  const unit = labels.entitySingular;
  const regLower = labels.regionLabel.toLowerCase();
  const pool = getPoolForMode(dataset, mode);
  const targets = shuffle(pool).slice(0, Math.min(QUIZ_LENGTH, pool.length));
  const mixedKinds = ['capitals', 'regions'];
  if (getPoolForMode(dataset, 'flags').length > 0) mixedKinds.push('flags');
  if (getPoolForMode(dataset, 'coats').length > 0) mixedKinds.push('coats');
  if (getPoolForMode(dataset, 'gastronomy').length > 0) mixedKinds.push('gastronomy');
  if (getPoolForMode(dataset, 'resources').length > 0) mixedKinds.push('resources');

  return targets.map((target, index) => {
    const kind = mode === 'mixed' ? mixedKinds[index % mixedKinds.length] : mode;

    if (kind === 'map-locate') {
      return {
        kind,
        target,
        prompt: `Ubica en el mapa: ${target.name}`,
        hint: `Capital: ${target.capital}`,
        options: [],
      };
    }

    if (kind === 'capitals') {
      const distractors = shuffle(
        dataset.entities.filter((e) => e.id !== target.id && e.capital !== target.capital)
      )
        .slice(0, 3)
        .map((e) => ({ value: e.capital, label: e.capital, isCorrect: false }));

      return {
        kind,
        target,
        prompt: `¿Cuál es la capital de ${target.name}?`,
        hint: target.type ? `${target.type} · ${target.regionName}` : target.locationText || target.regionName,
        showFlag: Boolean(target.flag?.url),
        options: shuffle([
          { value: target.capital, label: target.capital, isCorrect: true },
          ...distractors,
        ]),
      };
    }

    if (kind === 'flags') {
      return {
        kind,
        target,
        prompt: `¿A qué ${unit} pertenece esta bandera?`,
        hint: target.flag?.description || 'Observa los colores y elementos de la bandera.',
        showFlag: true,
        largeFlag: true,
        options: buildEntityNameOptions(dataset, target),
      };
    }

    if (kind === 'coats') {
      return {
        kind,
        target,
        prompt: `¿A qué ${unit} pertenece este escudo de armas?`,
        hint: target.coatOfArms?.description || 'Observa los elementos heráldicos del escudo.',
        showCoat: true,
        largeFlag: true,
        options: buildEntityNameOptions(dataset, target),
      };
    }

    if (kind === 'gastronomy') {
      return {
        kind,
        target,
        prompt: `¿De qué ${unit} es típica esta gastronomía?`,
        hint: target.gastronomy.join(' · '),
        showFlag: false,
        options: buildEntityNameOptions(dataset, target),
      };
    }

    if (kind === 'resources') {
      const clues = [
        ...(Array.isArray(target.naturalResources) ? target.naturalResources.slice(0, 2) : []),
        ...(Array.isArray(target.traditions) ? target.traditions.slice(0, 1) : []),
      ];
      return {
        kind,
        target,
        prompt: `¿Qué ${unit} destaca por estos recursos y tradiciones?`,
        hint: clues.join(' · '),
        showFlag: false,
        options: buildEntityNameOptions(dataset, target),
      };
    }

    // kind === 'regions'
    const distractors = shuffle(
      dataset.regions.filter((r) => r.id !== target.regionId)
    )
      .slice(0, 3)
      .map((r) => ({ value: r.id, label: r.name, isCorrect: false }));

    return {
      kind: 'regions',
      target,
      prompt: `¿A qué ${regLower} pertenece ${target.name}?`,
      hint: `Capital: ${target.capital}`,
      showFlag: Boolean(target.flag?.url),
      options: shuffle([
        { value: target.regionId, label: target.regionName, isCorrect: true },
        ...distractors,
      ]),
    };
  });
}

const KIND_LABELS = {
  'map-locate': 'Ubica en el mapa',
  capitals: 'Capitales',
  flags: 'Banderas',
  coats: 'Escudos regionales',
  regions: 'Regiones',
  gastronomy: 'Gastronomía típica',
  resources: 'Recursos y cultura',
};

function getKindLabel(kind, labels) {
  if (kind === 'coats' && labels?.coatQuizTitle) {
    return labels.coatQuizTitle;
  }
  if (kind === 'regions' && labels?.regionLabelPlural) {
    return labels.regionLabelPlural.charAt(0).toUpperCase() + labels.regionLabelPlural.slice(1);
  }
  return KIND_LABELS[kind] || 'Quiz';
}

/**
 * Create and mount the interactive Quiz module inside container.
 * @param {HTMLElement} container
 * @param {{
 *   dataset: object,
 *   progress: object,
 *   onGoHome: () => void,
 *   onOpenExplorer: (entityId?: string | null) => void,
 *   onCompleteQuiz: (result: { mode: string, correct: number, total: number, bestStreak: number }) => object,
 * }} callbacks
 */
export function mountQuizView(
  container,
  { dataset, progress, onGoHome, onOpenExplorer, onCompleteQuiz }
) {
  const labels = getMapUiLabels(dataset);
  const quizModes = getQuizModes(labels).filter(
    (mode) => getPoolForMode(dataset, mode.id).length > 0
  );
  let latestProgress = progress;
  let stage = 'lobby'; // 'lobby' | 'playing' | 'results'
  let activeMode = null;
  let questions = [];
  let currentIdx = 0;
  let answered = false;
  let selectedAnswer = null;
  let isCurrentCorrect = false;
  let correctCount = 0;
  let streak = 0;
  let bestStreak = 0;
  let history = [];
  let mapController = null;

  function clearMapController() {
    mapController?.destroy?.();
    mapController = null;
  }

  function startQuiz(modeId) {
    activeMode = modeId;
    questions = buildQuestions(dataset, modeId, labels);
    currentIdx = 0;
    answered = false;
    selectedAnswer = null;
    isCurrentCorrect = false;
    correctCount = 0;
    streak = 0;
    bestStreak = 0;
    history = [];
    clearMapController();
    stage = 'playing';
    render();
  }

  function recordAnswer(choiceValue, correct, pickedLabel = null) {
    if (answered) return;
    answered = true;
    selectedAnswer = choiceValue;
    isCurrentCorrect = correct;

    if (correct) {
      correctCount += 1;
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
    } else {
      streak = 0;
    }

    const q = questions[currentIdx];
    history.push({
      question: q,
      correct,
      pickedLabel,
    });

    if (q.kind === 'map-locate' && mapController) {
      mapController.update({
        quizCorrectId: q.target.id,
        quizWrongId: correct ? null : choiceValue,
      });
      renderMapPromptOverlay();
    } else {
      render();
    }
  }

  function goNextQuestion() {
    if (currentIdx + 1 >= questions.length) {
      stage = 'results';
      clearMapController();
      latestProgress = onCompleteQuiz({
        mode: activeMode,
        correct: correctCount,
        total: questions.length,
        bestStreak,
      });
      render();
      return;
    }

    currentIdx += 1;
    answered = false;
    selectedAnswer = null;
    isCurrentCorrect = false;

    const q = questions[currentIdx];
    if (q.kind === 'map-locate' && mapController) {
      mapController.update({ quizCorrectId: null, quizWrongId: null });
      renderMapPromptOverlay();
    } else {
      render();
    }
  }

  function renderHeader(subtitle) {
    return `
      <header class="quiz-header">
        <div class="quiz-header__left">
          <button type="button" class="btn btn--ghost btn--sm" data-nav="home">
            <span aria-hidden="true">←</span>
            <span>Inicio</span>
          </button>
          <div>
            <h1 class="explorer-title">Quizes de Geografía</h1>
            <span class="explorer-subtitle">${escapeHtml(subtitle)}</span>
          </div>
        </div>
        <div class="quiz-header__right">
          ${
            stage !== 'lobby'
              ? `<button type="button" class="btn btn--secondary btn--sm" data-nav="lobby">
                  Modos
                </button>`
              : ''
          }
          <button type="button" class="btn btn--primary btn--sm" data-nav="explorer">
            🗺️ Explorador
          </button>
        </div>
      </header>
    `;
  }

  function bindHeaderNav() {
    container.querySelector('[data-nav="home"]')?.addEventListener('click', () => {
      clearMapController();
      onGoHome();
    });
    container.querySelector('[data-nav="explorer"]')?.addEventListener('click', () => {
      clearMapController();
      onOpenExplorer(null);
    });
    container.querySelector('[data-nav="lobby"]')?.addEventListener('click', () => {
      stage = 'lobby';
      clearMapController();
      render();
    });
  }

  function renderLobby() {
    const stats = latestProgress.quizStats || {
      gamesPlayed: 0,
      totalCorrect: 0,
      totalQuestions: 0,
      bestScorePct: 0,
      bestStreak: 0,
      byMode: {},
    };
    const accuracyPct =
      stats.totalQuestions > 0 ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100) : 0;

    const cardsHtml = quizModes.map((mode) => {
      const modeBest = stats.byMode?.[mode.id];
      const availableCount = getPoolForMode(dataset, mode.id).length;
      const disabled = availableCount === 0;
      return `
        <article class="quiz-mode-card">
          <div class="quiz-mode-card__top">
            <span class="quiz-mode-card__icon" aria-hidden="true">${mode.icon}</span>
            <div class="quiz-mode-card__badges">
              <span class="badge badge--neutral">${escapeHtml(mode.badge)}</span>
              ${
                typeof modeBest === 'number'
                  ? `<span class="badge badge--success">Mejor: ${modeBest}%</span>`
                  : ''
              }
            </div>
          </div>
          <h2 class="quiz-mode-card__title">${escapeHtml(mode.title)}</h2>
          <p class="quiz-mode-card__desc">${escapeHtml(mode.description)}</p>
          <button
            type="button"
            class="btn btn--primary btn--sm quiz-mode-card__btn"
            data-start-quiz="${escapeHtml(mode.id)}"
            ${disabled ? 'disabled' : ''}
          >
            Comenzar (${Math.min(QUIZ_LENGTH, availableCount)} preguntas) →
          </button>
        </article>
      `;
    }).join('');

    container.innerHTML = `
      <div class="quiz-shell">
        ${renderHeader(dataset.title)}
        <main class="quiz-main">
          <section class="quiz-stats-banner" aria-label="Estadísticas locales de quizes">
            <div class="stat-box">
              <span class="stat-box__label">Partidas completadas</span>
              <span class="stat-box__value">${stats.gamesPlayed}</span>
            </div>
            <div class="stat-box">
              <span class="stat-box__label">Precisión global</span>
              <span class="stat-box__value">${accuracyPct}%</span>
            </div>
            <div class="stat-box">
              <span class="stat-box__label">Mejor puntaje</span>
              <span class="stat-box__value">${stats.bestScorePct}%</span>
            </div>
            <div class="stat-box">
              <span class="stat-box__label">Mejor racha</span>
              <span class="stat-box__value">🔥 ${stats.bestStreak}</span>
            </div>
          </section>

          <section class="quiz-lobby-section">
            <div class="quiz-lobby-section__header">
              <h2 class="section-title">Elige una modalidad de práctica</h2>
              <p class="section-subtitle">
                Preguntas generadas dinámicamente desde <code>src/data/${escapeHtml(dataset.id)}.json</code>.
              </p>
            </div>
            <div class="quiz-lobby-grid">
              ${cardsHtml}
            </div>
          </section>
        </main>
      </div>
    `;

    bindHeaderNav();
    container.querySelectorAll('[data-start-quiz]').forEach((btn) => {
      btn.addEventListener('click', () => startQuiz(btn.getAttribute('data-start-quiz')));
    });
  }

  function renderMapPromptOverlay() {
    const q = questions[currentIdx];
    const total = questions.length;
    const pct = Math.round(((currentIdx + (answered ? 1 : 0)) / total) * 100);
    const barEl = container.querySelector('.quiz-map-prompt');
    if (!barEl) return;

    const isLast = currentIdx + 1 >= total;
    barEl.innerHTML = `
      <div class="quiz-hud">
        <span class="quiz-hud__step">Pregunta <strong>${currentIdx + 1}</strong> / ${total}</span>
        <div class="quiz-hud__metrics">
          <span class="badge badge--success">✓ ${correctCount}</span>
          <span class="badge badge--neutral">🔥 Racha: ${streak}</span>
        </div>
      </div>
      <div class="progress-bar progress-bar--sm">
        <div class="progress-bar__fill" style="width:${pct}%"></div>
      </div>
      <div class="quiz-map-prompt__row">
        <div>
          <h2 class="quiz-map-prompt__title">${escapeHtml(q.prompt)}</h2>
          <p class="quiz-map-prompt__hint">${escapeHtml(q.hint)}</p>
        </div>
        ${
          answered
            ? `<div class="quiz-map-prompt__feedback ${isCurrentCorrect ? 'is-correct' : 'is-wrong'}">
                <span>${
                  isCurrentCorrect
                    ? `¡Correcto! ${escapeHtml(q.target.name)} · ${escapeHtml(q.target.regionName)}.`
                    : `No exactamente. El territorio señalado en verde es ${escapeHtml(q.target.name)}.`
                }</span>
                <button type="button" class="btn btn--primary btn--sm" data-action="next-question">
                  ${isLast ? 'Ver resultados →' : 'Siguiente →'}
                </button>
              </div>`
            : `<span class="quiz-map-prompt__tip">Haz clic o toca el territorio en el mapa</span>`
        }
      </div>
    `;

    barEl.querySelector('[data-action="next-question"]')?.addEventListener('click', goNextQuestion);
  }

  function renderPlaying() {
    const q = questions[currentIdx];
    const modeInfo = quizModes.find((m) => m.id === activeMode);

    if (q.kind === 'map-locate') {
      container.innerHTML = `
        <div class="quiz-shell quiz-shell--map">
          ${renderHeader(modeInfo?.title || 'Ubica en el Mapa')}
          <div class="quiz-map-layout">
            <section class="quiz-map-prompt" aria-live="polite"></section>
            <section class="quiz-map-board" aria-label="Mapa mudo interactivo"></section>
          </div>
        </div>
      `;
      bindHeaderNav();

      const boardEl = container.querySelector('.quiz-map-board');
      mapController = createMapCanvas(boardEl, {
        dataset,
        mode: 'quiz-locate',
        onSelectEntity: (entityId) => {
          if (answered) return;
          const activeQ = questions[currentIdx];
          const picked = dataset.entityById.get(entityId);
          recordAnswer(entityId, entityId === activeQ.target.id, picked?.name || entityId);
        },
      });
      mapController.update({ quizCorrectId: null, quizWrongId: null });
      renderMapPromptOverlay();
      return;
    }

    const total = questions.length;
    const pct = Math.round(((currentIdx + (answered ? 1 : 0)) / total) * 100);
    const isLast = currentIdx + 1 >= total;

    const optionsHtml = q.options
      .map((opt, idx) => {
        let stateClass = '';
        if (answered) {
          if (opt.isCorrect) stateClass = 'is-correct';
          else if (selectedAnswer === opt.value) stateClass = 'is-wrong';
          else stateClass = 'is-dimmed';
        }
        const letter = String.fromCharCode(65 + idx);
        return `
          <button
            type="button"
            class="quiz-option-btn ${stateClass}"
            data-option-index="${idx}"
            ${answered ? 'disabled' : ''}
          >
            <span class="quiz-option-btn__key">${letter}</span>
            <span class="quiz-option-btn__label">${escapeHtml(opt.label)}</span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="quiz-shell">
        ${renderHeader(modeInfo?.title || 'Quiz')}
        <main class="quiz-main quiz-main--narrow">
          <div class="quiz-stage">
            <div class="quiz-hud">
              <span class="quiz-hud__step">Pregunta <strong>${currentIdx + 1}</strong> de ${total}</span>
              <div class="quiz-hud__metrics">
                <span class="badge badge--success">✓ ${correctCount}</span>
                <span class="badge badge--neutral">🔥 Racha: ${streak}</span>
              </div>
            </div>

            <div class="progress-bar progress-bar--sm">
              <div class="progress-bar__fill" style="width:${pct}%"></div>
            </div>

            <article class="quiz-card">
              <span class="badge badge--neutral">${escapeHtml(getKindLabel(q.kind, labels))}</span>

              ${
                q.showCoat && q.target.coatOfArms?.url
                  ? `<div class="quiz-flag-stage quiz-flag-stage--large quiz-coat-stage">
                      <img
                        class="quiz-flag-img"
                        src="${escapeHtml(q.target.coatOfArms.url)}"
                        alt="${q.kind === 'coats' ? 'Escudo de armas por identificar' : escapeHtml(q.target.coatOfArms.alt)}"
                        decoding="async"
                      />
                    </div>`
                  : q.showFlag && q.target.flag?.url
                  ? `<div class="quiz-flag-stage ${q.largeFlag ? 'quiz-flag-stage--large' : ''}">
                      <img
                        class="quiz-flag-img"
                        src="${escapeHtml(q.target.flag.url)}"
                        alt="${q.kind === 'flags' ? 'Bandera por identificar' : escapeHtml(q.target.flag.alt)}"
                        decoding="async"
                      />
                    </div>`
                  : ''
              }

              <h2 class="quiz-card__prompt">${escapeHtml(q.prompt)}</h2>
              <p class="quiz-card__hint">${
                (q.kind === 'flags' || q.kind === 'coats') && !answered
                  ? `Selecciona la opción correspondiente (${escapeHtml(labels.entitySingular)}).`
                  : escapeHtml(q.hint)
              }</p>

              <div class="quiz-options-grid">
                ${optionsHtml}
              </div>

              ${
                answered
                  ? `<div class="quiz-feedback ${isCurrentCorrect ? 'is-correct' : 'is-wrong'}" aria-live="polite">
                      <div class="quiz-feedback__body">
                        <strong>${isCurrentCorrect ? '¡Respuesta correcta!' : 'Respuesta incorrecta'}</strong>
                        <p>
                          <strong>${escapeHtml(q.target.name)}</strong> · Capital:
                          <strong>${escapeHtml(q.target.capital)}</strong> · ${escapeHtml(q.target.regionName)}
                        </p>
                      </div>
                      <button type="button" class="btn btn--primary" data-action="next-question">
                        ${isLast ? 'Ver resultados →' : 'Siguiente pregunta →'}
                      </button>
                    </div>`
                  : ''
              }
            </article>
          </div>
        </main>
      </div>
    `;

    bindHeaderNav();

    container.querySelectorAll('[data-option-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opt = q.options[Number(btn.getAttribute('data-option-index'))];
        if (!opt) return;
        recordAnswer(opt.value, opt.isCorrect, opt.label);
      });
    });

    container.querySelector('[data-action="next-question"]')?.addEventListener('click', goNextQuestion);
  }

  function renderResults() {
    const total = questions.length;
    const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const modeInfo = quizModes.find((m) => m.id === activeMode);

    let headline = '¡Sigue explorando!';
    let toneClass = 'is-practice';
    if (scorePct >= 80) {
      headline = '¡Dominio sobresaliente!';
      toneClass = 'is-great';
    } else if (scorePct >= 50) {
      headline = '¡Buen trabajo!';
      toneClass = 'is-good';
    }

    const reviewRows = history
      .map(({ question, correct }) => {
        const entity = question.target;
        return `
          <li class="quiz-review-item ${correct ? 'is-correct' : 'is-wrong'}">
            <span class="quiz-review-item__mark" aria-hidden="true">${correct ? '✓' : '✕'}</span>
            ${
              entity.flag?.url
                ? `<img class="entity-list__flag" src="${escapeHtml(entity.flag.url)}" alt="" loading="lazy" decoding="async" />`
                : ''
            }
            <div class="quiz-review-item__text">
              <strong>${escapeHtml(entity.name)}</strong>
              <span>Capital: ${escapeHtml(entity.capital)} · ${escapeHtml(entity.regionName)}</span>
            </div>
            <button
              type="button"
              class="btn btn--ghost btn--xs"
              data-explore-entity="${escapeHtml(entity.id)}"
            >
              Ver ficha
            </button>
          </li>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="quiz-shell">
        ${renderHeader(`Resultados · ${modeInfo?.title || 'Quiz'}`)}
        <main class="quiz-main quiz-main--narrow">
          <section class="quiz-results-card ${toneClass}">
            <span class="badge badge--neutral">${escapeHtml(modeInfo?.title || 'Quiz completado')}</span>
            <h2 class="quiz-results-card__title">${headline}</h2>
            <div class="quiz-results-score">
              <div class="quiz-results-score__big">${correctCount} <small>/ ${total}</small></div>
              <div class="quiz-results-score__meta">
                <span><strong>${scorePct}%</strong> de aciertos</span>
                <span>🔥 Racha máxima: <strong>${bestStreak}</strong></span>
              </div>
            </div>

            <div class="quiz-results-actions">
              <button type="button" class="btn btn--primary" data-action="replay">
                Jugar de nuevo
              </button>
              <button type="button" class="btn btn--secondary" data-action="change-mode">
                Cambiar modalidad
              </button>
              <button type="button" class="btn btn--ghost" data-action="go-explorer">
                Ir al Explorador
              </button>
            </div>
          </section>

          <section class="quiz-review-card">
            <h3 class="section-title">Resumen de territorios</h3>
            <ul class="quiz-review-list">
              ${reviewRows}
            </ul>
          </section>
        </main>
      </div>
    `;

    bindHeaderNav();
    container.querySelector('[data-action="replay"]')?.addEventListener('click', () => startQuiz(activeMode));
    container.querySelector('[data-action="change-mode"]')?.addEventListener('click', () => {
      stage = 'lobby';
      render();
    });
    container.querySelector('[data-action="go-explorer"]')?.addEventListener('click', () => onOpenExplorer(null));
    container.querySelectorAll('[data-explore-entity]').forEach((btn) => {
      btn.addEventListener('click', () => onOpenExplorer(btn.getAttribute('data-explore-entity')));
    });
  }

  function render() {
    if (stage === 'lobby') renderLobby();
    else if (stage === 'playing') renderPlaying();
    else renderResults();
  }

  render();
}
