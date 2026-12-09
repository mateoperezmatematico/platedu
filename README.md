# PlatEdu Geo · Atlas Interactivo de Venezuela

Plataforma web educativa e interactiva de geografía enfocada en Venezuela, construida sin backend, sin login y sin base de datos externa (progreso guardado localmente en `localStorage`).

## Características principales

- **Diseño responsive mobile-first**: panel lateral en escritorio y hoja inferior deslizable en teléfonos.
- **Datos desacoplados en JSON**: toda la información geográfica, regional, cultural, gastronómica y heráldica reside en `src/data/venezuela.json` (con respaldo estático en `src/data/venezuela.data.js`) para reutilizar el motor con futuros mapas de Geografía Universal.
- **Pantalla de inicio con Ficha País**: resumen general de la República Bolivariana de Venezuela (Bandera y Escudo Nacional, símbolos patrios y naturales, límites geográficos y datos clave) junto al progreso local del estudiante.
- **Modo Explorador**: mapa SVG interactivo de los 23 estados, el Distrito Capital y las Dependencias Federales con fichas detalladas (bandera, escudo de armas, capital, región, clima y bioma, relieve, recursos naturales, gastronomía típica y tradiciones) y búsqueda inteligente.
- **Modo Quizes**: 8 modalidades de práctica (*Ubica en el Mapa*, *Capitales*, *Banderas*, *Escudos Regionales*, *Regiones*, *Gastronomía Típica*, *Recursos y Cultura* y *Reto Mixto*).
- **Resiliencia offline**: Service Worker (`sw.js`) + compresión GZIP y soporte dual-stack IPv4/IPv6 en `serve.py`.

## Estructura del proyecto

- `index.html`: documento principal con rutas relativas (`./`).
- `src/main.js`: enrutamiento entre Inicio, Explorador y Quizes y registro de Service Worker.
- `src/components/`: `HomeView.js`, `MapCanvas.js`, `InfoPanel.js`, `QuizView.js`.
- `src/services/`: `dataLoader.js` y `storage.js`.
- `src/data/`: `venezuela.json` y `venezuela.data.js`.
- `src/assets/`: fuentes editables `.svg` y versiones optimizadas `.webp` de banderas (`flags/venezuela/`) y escudos (`coats/venezuela/`).
- `scripts/svg-to-webp.mjs`: script para regenerar los `.webp` desde los `.svg` sin borrar los originales.
- `serve.py` / `iniciar-servidor.bat`: servidor HTTP/1.1 multi-interfaz con `gzip`.

## Cómo ejecutarlo localmente

### Con Python (sin dependencias externas)

```bash
py serve.py
```

O haciendo doble clic en `iniciar-servidor.bat` en Windows, y abriendo `http://127.0.0.1:4173/` o `http://localhost:4173/`.

### Regenerar imágenes `.webp` después de editar un `.svg`

Los `.svg` se conservan íntegros como archivos fuente editables; si modificas algún `.svg`, regenera los `.webp` con:

```bash
npx --yes --package=sharp node scripts/svg-to-webp.mjs
```

### Con Vite (opcional)

```bash
npm install
npm run dev
```

## Publicación en la web

El proyecto usa rutas relativas (`./`) y `base: './'` en `vite.config.js`, por lo que puede publicarse directamente como sitio estático en GitHub Pages, Netlify, Vercel o Cloudflare Pages.
