# PlatEdu Geo · Atlas Interactivo (Venezuela y Geografía Universal)

> **Nota para quien llega por primera vez:** Esta carpeta contiene el código fuente y las imágenes de una **página web educativa e instalable (PWA)** con dos secciones: **Geografía Nacional (Venezuela)** y **Geografía Universal (6 continentes, 195 países soberanos)**. No necesitas conocimientos técnicos ni programación para abrirla o usarla.

---

## ¿Qué es PlatEdu Geo?

**PlatEdu Geo** es un atlas interactivo gratuito diseñado para aprender geografía desde el navegador o como App instalada (en computadora, tablet o teléfono móvil):

- **Sin registros ni contraseñas:** entras directo a explorar y jugar, sin crear cuentas.
- **Sin base de datos externa:** tu avance (territorios visitados, favoritos y puntuaciones de quizes) se guarda automáticamente en tu propio navegador, de forma independiente para cada mapa.
- **Banderas oficiales de Wikimedia Commons:** los **196 países y territorios** de Geografía Universal usan sus banderas `.svg` oficiales descargadas de Wikimedia Commons (junto a copias ligeras `.webp` para carga instantánea).
- **Diseño adaptable:** se ajusta tanto a pantallas grandes de PC (panel lateral) como a teléfonos (panel inferior deslizable).

---

## ¿Qué puedes hacer dentro de la plataforma?

1. **Geografía Nacional · 🇻🇪 Venezuela (Ficha completa)**
   - Recorre los **23 estados**, el **Distrito Capital** y las **Dependencias Federales** con **bandera, escudo de armas, capital, región, clima, recursos naturales, gastronomía típica y tradiciones**.
   - Incluye **8 modos de quiz** y Ficha País en la pantalla de inicio.

2. **Geografía Universal · 6 Continentes (196 países y territorios, simple y directo)**
   - Cambia en un clic entre **🌎 América del Sur (12)**, **🧭 Norte, Centroamérica y Caribe (23)**, **🌍 Europa (45)**, **🌍 África (54)**, **🌏 Asia (48)** y **🦘 Oceanía (14)**.
   - Cada ficha muestra únicamente lo esencial: **país, ubicación (mapa + subregión), bandera oficial (Wikimedia Commons) y capital**.
   - Incluye **5 modos de quiz** enfocados: *Ubica en el Mapa*, *Capitales*, *Banderas*, *Subregiones* y *Reto Mixto*.

3. **Modo Quizes (Juegos de Preguntas)**
   - **8 modalidades** para practicar de forma divertida:
     1. **Ubica en el Mapa:** señala el estado directamente sobre el mapa mudo.
     2. **Capitales:** elige la capital oficial correcta.
     3. **Banderas:** reconoce a qué entidad pertenece cada bandera.
     4. **Escudos Regionales:** identifica la entidad a partir de su escudo de armas.
     5. **Regiones:** agrupa cada estado según su región geográfica.
     6. **Gastronomía Típica:** relaciona platos, bebidas y dulces con su estado.
     7. **Recursos y Cultura:** identifica territorios por su economía y tradiciones.
     8. **Reto Mixto:** combina preguntas aleatorias de todas las categorías.

---

## ¿Cómo abrir la página en tu computadora?

Para que las imágenes, el mapa y las animaciones carguen correctamente, la página debe abrirse mediante un pequeño servidor local (no basta con hacer doble clic directo en `index.html`).

### Opción 1 (Recomendada y 100% segura): Instalar PlatEdu Geo como App (PWA)
Funciona en **Windows, Android, iPhone, iPad y Mac** sin descargar `.exe` ni instalar Python, y sin advertencias de antivirus:

1. Abre la página oficial en tu navegador:  
   https://mateoperezmatematico.github.io/platedu/
2. Pulsa el botón **«📲 Instalar App»** arriba a la derecha (en iPhone o iPad con Safari, toca **Compartir → Añadir a pantalla de inicio**).
3. Se creará el ícono de **PlatEdu Geo** en tu pantalla o escritorio y se abrirá como una aplicación propia (sin barra de navegador) que también funciona **sin conexión a internet**.

### Opción 2: Modo local en tu PC con Python (`PlatEdu.lnk` o `iniciar-servidor.bat`)
1. Asegúrate de tener **Python 3** instalado en tu PC.
2. Haz doble clic en **`PlatEdu`** (o ejecuta `launcher/platedu_app.pyw` para ventana de app sin consola negra, o **`iniciar-servidor.bat`** para modo consola).
3. Si descargaste el proyecto en una computadora nueva y quieres el acceso directo con ícono, ejecuta `launcher/crear-acceso-directo.ps1`.
4. Abre http://127.0.0.1:4173/ o http://localhost:4173/ en tu navegador (o la dirección Wi-Fi mostrada para abrirla desde tu teléfono en la misma red).

### Opción 3: Para desarrolladores (Node.js + Vite)
Si prefieres trabajar con el servidor de desarrollo de Vite:

```bash
npm install
npm run dev
```

---

## ¿Qué hay dentro de esta carpeta? (Guía en palabras simples)

| Archivo o carpeta | ¿Para qué sirve? |
| :--- | :--- |
| **`manifest.webmanifest`** | Archivo de configuración PWA que permite instalar PlatEdu Geo como aplicación nativa en Windows, Android e iOS sin alertas de antivirus. |
| **`src/services/pwaInstall.js`** | Lógica modular que gestiona el botón **«Instalar App»** y detecta si PlatEdu Geo ya está instalada. |
| **`launcher/`** | Lanzador gráfico local en Python (`platedu_app.pyw`) y creador de accesos directos (`crear-acceso-directo.ps1`) con el ícono de PlatEdu. |
| **`src/assets/icons/`** | Íconos oficiales de PlatEdu Geo en `.ico`, `.png` y `.webp` para el escritorio, el navegador y la cabecera de la web. |
| **`index.html`** | Es la puerta de entrada de la página web. |
| **`iniciar-servidor.bat`** | Acceso directo alternativo en Windows para encender el servidor con Python. |
| **`serve.py`** | Programa en Python que hace visible la página en tu navegador y en tu Wi-Fi local (con compresión rápida). |
| **`actualizar-github.bat`** | Acceso directo en Windows para guardar y subir cambios nuevos al repositorio en GitHub. |
| **`src/data/catalog.js`** | Catálogo de los 7 módulos activos (Venezuela + los 6 continentes de Geografía Universal). |
| **`src/data/*.json` / `*.data.js`** | Datos y mapas SVG desacoplados (`venezuela`, `suramerica`, `norte-centro-america`, `europa`, `africa`, `asia`, `oceania`) con copia de respaldo offline. |
| **`src/assets/flags/world/`** | Las **196 banderas `.svg` oficiales de Wikimedia Commons** y sus copias ligeras `.webp` para Geografía Universal. |
| **`src/assets/flags/venezuela/` y `coats/venezuela/`** | Banderas y escudos de Venezuela y sus entidades regionales (`.svg` originales + `.webp`). |
| **`src/components/`** | Piezas visuales de la web (`HomeView.js` para Inicio, `MapCanvas.js` para el mapa, `InfoPanel.js` para la ficha de cada estado y `QuizView.js` para los quizes). |
| **`src/styles/main.css`** | Colores, tipografía, botones y adaptación automática a pantallas móviles y de escritorio. |
| **`sw.js`** | Sistema de memoria temporal (*Service Worker*) que permite abrir partes de la página incluso con mala conexión. |
| **`scripts/svg-to-webp.mjs`** | Herramienta para actualizar las imágenes ligeras `.webp` si alguna vez editas un dibujo `.svg`. |

---

## Preguntas frecuentes

- **¿Por qué hay archivos `.svg` y `.webp` con el mismo nombre?**  
  Los archivos **`.svg`** son los dibujos originales de alta calidad por si alguien quiere editarlos en programas de diseño (como Inkscape o Illustrator). Los archivos **`.webp`** son versiones optimizadas mucho más livianas que usa la página para cargar rápido y sin trabarse.  
  Si editas un `.svg`, puedes regenerar su `.webp` automáticamente ejecutando en la terminal:
  ```bash
  npx --yes --package=sharp node scripts/svg-to-webp.mjs
  ```

- **¿Dónde se guarda mi progreso si no hay cuenta ni login?**  
  Se guarda en la memoria local (`localStorage`) del navegador que estés usando. Si entras desde otro navegador o dispositivo distinto, comenzarás con un progreso nuevo en ese equipo.

- **¿Cómo publicarla para que cualquiera la abra por internet?**  
  La página está lista para funcionar como sitio web estático (sin servidor de pago ni base de datos). En GitHub solo debes ir a **Settings → Pages**, elegir la rama **`main`** (carpeta raíz `/`) y guardar: GitHub generará un enlace público para compartir en cualquier red.
