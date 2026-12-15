# PlatEdu Geo · Atlas Interactivo de Venezuela

> **Nota para quien llega por primera vez:** Esta carpeta contiene el código fuente y las imágenes de una **página web educativa de geografía de Venezuela**. No necesitas conocimientos técnicos ni programación para abrirla o usarla.

---

## ¿Qué es PlatEdu Geo?

**PlatEdu Geo** es un atlas interactivo gratuito diseñado para aprender sobre Venezuela desde el navegador web (en computadora, tablet o teléfono móvil):

- **Sin registros ni contraseñas:** entras directo a explorar y jugar, sin crear cuentas.
- **Sin base de datos externa:** tu avance (estados visitados, favoritos y puntuaciones de quizes) se guarda automáticamente en tu propio navegador.
- **Diseño adaptable:** se ajusta tanto a pantallas grandes de PC (panel lateral) como a teléfonos (panel inferior deslizable).

---

## ¿Qué puedes hacer dentro de la plataforma?

1. **Pantalla de Inicio y Ficha País**
   - Presenta información general de la **República Bolivariana de Venezuela**: Bandera Nacional, Escudo Nacional, capital, superficie, población aproximada, símbolos patrios y naturales (Araguaney, Orquídea, Turpial, Himno Nacional), límites geográficos y datos destacados.
   - Muestra un resumen en tiempo real de tu progreso local.

2. **Modo Explorador (Mapa Interactivo)**
   - Recorre un mapa interactivo de los **23 estados**, el **Distrito Capital** y las **Dependencias Federales**.
   - Al tocar o hacer clic en cualquier territorio verás su ficha completa: **bandera, escudo de armas, capital, región, superficie, población, gentilicio, relieve, clima y bioma, hitos destacados, recursos naturales, gastronomía típica y tradiciones culturales**.
   - Incluye zoom, filtros por región y un buscador donde puedes escribir el nombre de un estado, capital, plato típico o recurso (por ejemplo: *«pisca»* o *«cacao»*).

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

### Opción 1: La más fácil en Windows (doble clic en `PlatEdu.exe`, sin instalar nada)
1. Haz doble clic en **`PlatEdu.exe`** (lo reconocerás por el ícono de PlatEdu).
2. La aplicación abrirá automáticamente **PlatEdu Geo** como ventana de escritorio y mostrará un panel pequeño con el enlace local (`http://127.0.0.1:4173/`) y el enlace para tu teléfono en el mismo Wi-Fi.
3. No necesitas tener Python ni Node.js instalados. Cuando termines de usarla, pulsa **«Cerrar servidor y salir»** (o desde el ícono en la bandeja del sistema).

### Opción 2: Con Python (`iniciar-servidor.bat` o `py serve.py`)
1. Asegúrate de tener **Python** instalado en tu PC.
2. Haz doble clic en **`iniciar-servidor.bat`** o escribe `py serve.py` en la terminal.
3. Abre `http://127.0.0.1:4173/` o `http://localhost:4173/` en tu navegador (o la dirección `http://192.168.x.x:4173/` desde tu teléfono en el mismo Wi-Fi).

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
| **`PlatEdu.exe`** | Aplicación ejecutable para Windows con el ícono de PlatEdu: enciende la plataforma y abre la ventana automáticamente sin necesitar Python. |
| **`launcher/`** | Código fuente (`PlatEduLauncher.cs`) y script (`build-exe.ps1`) con el que se construye `PlatEdu.exe`. |
| **`index.html`** | Es la puerta de entrada de la página web. |
| **`iniciar-servidor.bat`** | Acceso directo alternativo en Windows para encender el servidor con Python. |
| **`serve.py`** | Programa en Python que hace visible la página en tu navegador y en tu Wi-Fi local (con compresión rápida). |
| **`actualizar-github.bat`** | Acceso directo en Windows para guardar y subir cambios nuevos al repositorio en GitHub. |
| **`src/data/venezuela.json`** | Archivo de texto estructurado donde viven **todos los datos** (estados, capitales, gastronomía, recursos, clima, textos y coordenadas del mapa). Está separado del diseño para poder añadir mapas de otros países o del mundo en el futuro. |
| **`src/data/venezuela.data.js`** | Copia de respaldo de `venezuela.json` para que el atlas nunca falle si cambia o se corta la conexión a internet. |
| **`src/assets/flags/venezuela/`** | Banderas de Venezuela y sus entidades. |
| **`src/assets/coats/venezuela/`** | Escudos de armas nacionales y regionales. |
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
