/**
 * Central catalog of interactive map modules for PlatEdu Geo:
 * - Geografía Nacional (Venezuela, ficha completa)
 * - Geografía Universal (6 continentes, 195 países: país, ubicación, bandera y capital)
 */
export const MAP_CATALOG = [
  {
    id: 'venezuela',
    tabLabel: '🇻🇪 Venezuela',
    badge: 'Geografía Nacional',
    group: 'nacional',
    title: 'Venezuela: División Político-Territorial',
    subtitle: '23 estados, Distrito Capital y Dependencias Federales · Ficha completa',
    fileHint: 'src/data/venezuela.json',
    available: true,
    order: 1,
  },
  {
    id: 'suramerica',
    tabLabel: '🌎 América del Sur',
    badge: '12 países',
    group: 'universal',
    title: 'América del Sur',
    subtitle: '12 países · País, ubicación, bandera y capital',
    fileHint: 'src/data/suramerica.json',
    available: true,
    order: 2,
  },
  {
    id: 'norte-centro-america',
    tabLabel: '🧭 Norte y Centroamérica',
    badge: '23 países',
    group: 'universal',
    title: 'Norte, Centroamérica y Caribe',
    subtitle: '23 países · País, ubicación, bandera y capital',
    fileHint: 'src/data/norte-centro-america.json',
    available: true,
    order: 3,
  },
  {
    id: 'europa',
    tabLabel: '🌍 Europa',
    badge: '45 países',
    group: 'universal',
    title: 'Europa',
    subtitle: '45 países · País, ubicación, bandera y capital',
    fileHint: 'src/data/europa.json',
    available: true,
    order: 4,
  },
  {
    id: 'africa',
    tabLabel: '🌍 África',
    badge: '54 países',
    group: 'universal',
    title: 'África',
    subtitle: '54 países · País, ubicación, bandera y capital',
    fileHint: 'src/data/africa.json',
    available: true,
    order: 5,
  },
  {
    id: 'asia',
    tabLabel: '🌏 Asia',
    badge: '48 países',
    group: 'universal',
    title: 'Asia',
    subtitle: '48 países · País, ubicación, bandera y capital',
    fileHint: 'src/data/asia.json',
    available: true,
    order: 6,
  },
  {
    id: 'oceania',
    tabLabel: '🦘 Oceanía',
    badge: '14 países',
    group: 'universal',
    title: 'Oceanía',
    subtitle: '14 países · País, ubicación, bandera y capital',
    fileHint: 'src/data/oceania.json',
    available: true,
    order: 7,
  },
];

const DEFAULT_VENEZUELA_LABELS = {
  heroEyebrow: 'Geografía Nacional · Modo Explorador',
  heroTitle: 'Explora la geografía de Venezuela',
  heroSubtitle:
    'Recorre el mapa interactivo de los <strong>23 estados</strong>, el <strong>Distrito Capital</strong> y las <strong>Dependencias Federales</strong>. Consulta estado, capital, región, clima, recursos naturales, gastronomía típica y tradiciones directamente desde tu navegador.',
  exploreCta: 'Explorar Mapa de Venezuela',
  explorerTitle: 'Venezuela',
  mapAriaLabel: 'Mapa SVG interactivo de Venezuela',
  entitySingular: 'estado',
  entitySingularCap: 'Estado / Entidad',
  entityPlural: 'entidades',
  entityPluralCap: 'Estados',
  regionLabel: 'Región',
  regionLabelPlural: 'regiones',
  coatQuizTitle: 'Escudos Regionales',
};

/**
 * Return normalized UI labels for the active map dataset.
 * @param {object | null | undefined} dataset
 */
export function getMapUiLabels(dataset) {
  return {
    ...DEFAULT_VENEZUELA_LABELS,
    ...(dataset?.uiLabels || {}),
  };
}
