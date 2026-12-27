# Siguiente Lectura

App Android (APK) que ayuda a decidir qué leer después. Siempre entrega **dos libros**: el que se lee ahora y el siguiente para ir buscándolo.

## APK listo para instalar

- `SiguienteLectura-1.0.apk` (en la raíz de esta carpeta, ~43 MB; incluye 2.153 portadas).
- Firma de depuración (debug); sirve para instalarla en tu teléfono activando «Instalar apps desconocidas». Para publicarla en Play Store habría que firmarla en modo release.
- Incluye todo el catálogo y las portadas: funciona **sin conexión** (solo se abre el navegador externo si tocas «Ver ficha en Open Library»).

## Estado del catálogo (versión 1.0)

- **2.158 entradas**: **2.145 libros activos** y **13 libros vetados rescatables** desde Ajustes.
- 1.874 de ficción y 271 de no ficción; 27 géneros distintos.
- 2.153 con portada local y 5 con portada tipográfica de respaldo; 198 usan sinopsis de respaldo cuando Open Library no tiene descripción en español.
- 2 bilogías completas: *Romper el círculo / Volver a empezar* (Colleen Hoover) y *Hyperion / La caída de Hyperion* (Dan Simmons).
- Cada libro activo tiene edición en español y nota ≥ 6/10; sin sagas/trilogías, sin autoayuda/negocios, **sin poesía, sin historietas/cómics/manga y sin libros técnicos o de texto**.
- El catálogo incluye obras de todos los países, continentes y regiones: literatura original en español y traducciones al español de autores de todo el mundo, extraídas de Open Library (obras con al menos 3 valoraciones y edición en español).

## Reglas del recomendador

- Siempre dos libros: **1 = lectura actual**, **2 = siguiente** (estado “por conseguir” / “ya lo tengo”).
- Solo libros **autoconclusivos o bilogías** (máximo 2 partes). Nada de sagas ni trilogías.
- **Sin poesía ni historietas**: se excluyen poemarios, cómics, novelas gráficas y manga.
- **Sin libros técnicos ni de texto**: fuera manuales, tratados y libros de texto de cualquier carrera (programación, cálculo, derecho, contabilidad, medicina, ingeniería, etc.). Se conserva la divulgación científica y ensayos legibles para público general.
- **De todos los países, continentes y regiones**: el catálogo incluye obras originales de cualquier país y traducciones al español de literatura de todo el mundo; el único requisito de idioma es que exista una edición en español.
- **Nota mínima 6/10**, calculada como media ponderada (bayesiana) de las valoraciones de Open Library y reescalada a 1–10. Los libros con pocos votos se contraen hacia la media, así un libro con una sola valoración de 10 no colpea la lista.
- Debe existir una **edición en español** (original o traducida).
- **Sin autoayuda, motivación, desarrollo personal, ventas, negocios, liderazgo, productividad ni emprendimiento**. Los títulos vetados quedan en *Ajustes → Excepciones* por si quieres “rescatarlos”.
- **Dos modos de selección**:
  - *Con patrón*: alterna ficción y no ficción, evita repetir género, autor y extensión.
  - *Sorpresa*: muestreo aleatorio ponderado por nota y número de valoraciones, con diversidad suave.
- Si el libro actual es la primera parte de una bilogía, el siguiente será su segunda parte.
- Si terminas o abandonas el libro actual: el nº 2 pasa a ser el actual (página 0) y se elige un nuevo nº 2. Si abandonas la primera parte de una bilogía, no se propone su segunda parte.
- Si un libro no tiene sinopsis en español en Open Library, se incluye igualmente con una sinopsis de respaldo; la portada tampoco es obligatoria (portada tipográfica de respaldo).
- Si Open Library no responde directamente desde tu red al regenerar el catálogo, puedes usar el proxy de Google Traductor: `OL_BASE=https://openlibrary-org.translate.goog node scripts/build-catalog.mjs enrich`.

## Funciones de la app

- **Hoy**: portada, sinopsis, género, nota, tiempo estimado total y restante, barra de progreso, página actual editable (input + slider + botones), terminar (con nota opcional 1–10) y abandonar.
- **Para después**: ficha del siguiente libro, estado “por conseguir / ya lo tengo” y opción de cambiarlo por otro.
- **Ficha**: sinopsis, clasificación (ficción/no ficción + género), año, páginas, tiempo estimado, estructura (autoconclusivo o bilogía), editorial, ISBN, nota y enlace a Open Library.
- **Historial**: terminados, abandonados, nota media y nota puesta a cada libro.
- **Ajustes**: modo de selección, ritmo de lectura (min/página) para estimar tiempos, excepciones rescatables y borrado total de datos.
- Todo funciona **sin conexión** y los datos se guardan solo en el teléfono (`localStorage`).

## Datos

El catálogo se genera con `scripts/build-catalog.mjs`:

1. Descarga de Open Library las obras con edición en español y al menos 10 valoraciones (`scripts/harvest.mjs`).
2. Filtra por nota, votos, edición en español, ausencia de sagas/trilogías (marcas `Serie:`/`series:` en materias, patrones de títulos de sagas conocidas y palabras clave de la sinopsis), bloqueo de autoayuda/negocios y exclusión de poesía e historietas/cómics/manga (por género, autor y título).
3. Para cada obra elige la mejor edición en español (título, páginas, portada, editorial, ISBN) y una sinopsis en español (descripción de Open Library; si está en inglés se traduce automáticamente).
4. Descarga las portadas a `public/covers/` y escribe `src/data/catalog.json`.
5. `scripts/overrides.json` permite bloquear o permitir obras concretas tras la revisión manual.

Para regenerar el catálogo:

```bash
node scripts/harvest.mjs
node scripts/build-catalog.mjs filter
node scripts/build-catalog.mjs enrich
node scripts/build-catalog.mjs report   # informe de revisión en scripts/.cache/review.txt
node scripts/build-catalog.mjs finalize
```

## Desarrollo

Requisitos: Node 20+, JDK 21 y Android SDK (platform 35, build-tools 35.0.0).

```bash
npm install
npm run dev        # web en el navegador
npm test           # pruebas del motor de recomendación
npm run build      # compila la web (tsc + vite)
npm run cap:sync   # copia la web a android/
cd android && ./gradlew assembleDebug
```

El APK de depuración queda en `android/app/build/outputs/apk/debug/app-debug.apk` (la copia lista para instalar es `SiguienteLectura-1.0.apk`).

- `android/local.properties` debe apuntar al SDK (`sdk.dir=...`).
- Iconos y splash se generan con `node scripts/make-assets.mjs` (requiere `sharp`, ya en devDependencies).
- `npm test` ejecuta las pruebas del motor (reglas, bilogías, ascensos tras terminar/abandonar) y del catálogo real (300 sorteos válidos en ambos modos).
- `scripts/overrides.json` contiene las obras bloqueadas/permitidas tras la revisión manual y `scripts/duologies.json` define las bilogías.
- Las sinopsis provienen de las descripciones de Open Library; las que estaban en otro idioma se tradujeron automáticamente al español. Algunas pueden tener errores propios de la fuente o de la traducción automática.

## Idea para otro proyecto (futuro): Pokédex de libros físicos

Concepto para una app separada inspirada en Pokémon, pero basada en libros encontrados en el mundo físico y **sin ubicación/GPS**:

- **Avistamientos y capturas:** cada usuario registra los libros físicos que encuentra en la vida real (en librerías, ferias de usados, bibliotecas o estanterías) escaneando el ISBN y/o subiendo una foto real del ejemplar. Se distingue entre *avistado* (encontrado en físico) y *capturado/leído*.
- **Sin mapa ni geolocalización:** se preserva la privacidad y el foco queda en el descubrimiento personal, no en un mapa de tiendas.
- **Rareza orgánica:** la rareza surge de cuántas personas han encontrado ese libro en físico (común, poco común, raro) y de variantes por edición (ediciones antiguas, tapa dura, descatalogados o editoriales independientes como equivalentes a versiones «shiny»).
- **Catálogo comunitario real:** quienes suben ejemplares construyen un catálogo vivo con ediciones, páginas y portadas reales, con sello de «primer descubridor» para el primero en registrar un título.
- **Progresión tranquila:** colección por géneros, autores o países, sin ruido de red social tradicional.
