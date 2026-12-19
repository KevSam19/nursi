# NURSI — Enfermería en tus manos

## NURSI 1.2.0 — rediseño visual y PULSI animado

- Inicio rediseñado con panel de progreso de alto contraste y jerarquía visual más clara.
- PULSI actualizado con acabado más pulido, detalles clínicos, iluminación por capas y halo animado.
- Barra de navegación inferior flotante, con mayor separación y elevación visual.
- Se conserva el modo claro/oscuro y la opción de reducir movimiento.
- El flujo Android valida TypeScript y pruebas lógicas antes de compilar, y publica checksum SHA-256 junto al APK.


App móvil de estudio y práctica de enfermería, **100 % offline**, en español de México. Incluye academia con lecciones y exámenes, biblioteca clínica con referencias, 13 calculadoras, tarjetas de memoria con repaso espaciado, apuntes, registro de prácticas, tareas, logros con XP y respaldos cifrados. La mascota **PULSI** acompaña el avance con 10 expresiones.

Sin cuentas, sin servidores, sin anuncios, sin telemetría. Todos los datos personales viven en una base SQLite cifrada con SQLCipher en el propio teléfono.

---

## Estado del proyecto

Este repositorio contiene la app completa (código, contenido, assets y pruebas). **No incluye** `node_modules`, `android/` ni `ios/`: se generan al instalar y hacer `prebuild`.

### Verificado en este entorno

- **71/71 pruebas de lógica** (`node --test`): fórmulas de las 13 calculadoras clínicas, validaciones y contenedor cifrado `.nursibak` (XChaCha20-Poly1305 + PBKDF2-SHA256).
- **Chequeo de sintaxis** de los 74 archivos `.ts`/`.tsx` (0 diagnósticos).
- **Chequeo de tipos con stubs** de React Native/Expo: 0 errores en la lógica propia y en las props de los componentes internos.
- **Migraciones y seed ejecutados en SQLite real**: 30 tablas, 0 violaciones de llaves foráneas, 33 referencias, 11 materias, 14 lecciones, 14 temas, 25 exámenes, 42 preguntas, 58 tarjetas, 12 medicamentos, 34 contraindicaciones, 8 enfermedades, 8 procedimientos y 4 escalas.
- **Prueba de humo de repositorios con SQLite real** (adaptador de pruebas): perfil, preferencias, racha y XP, logros, lecciones, exámenes, tarjetas, biblioteca y favoritos, calculadoras e historial, apuntes, prácticas, tareas, búsqueda global y resumen del espacio.

### No verificado aquí (requiere tu equipo)

- **Compilación nativa/APK**: no hay Android SDK, Xcode ni acceso a EAS en este entorno.
- **`tsc --noEmit` con los tipos reales** de `react-native`, `expo-*`, etc. (no se pudieron instalar las dependencias aquí; se usaron stubs para validar la lógica propia).
- **SQLCipher real en dispositivo**: las pruebas de datos usaron SQLite estándar; el cifrado de la base solo se activa en un development build con `expo-build-properties` (`useSQLCipher: true`).
- **Pruebas visuales/en dispositivo** y comportamiento de teclado, hápticos y compartir archivos.

---

## Requisitos

- Node.js 18 o superior y npm.
- Para Android: Android Studio + SDK/emulador, o una cuenta de Expo/EAS.
- Para iOS: macOS con Xcode (o EAS Build).
- **No funciona en Expo Go**: SQLCipher y los módulos nativos requieren un *development build*.

## Instalación y arranque

```bash
npm install

# Genera los proyectos nativos (android/ e ios/) con los config plugins,
# incluido SQLCipher. Hazlo después de cambiar app.json o dependencias nativas.
npx expo prebuild --clean

# Development build local
npx expo run:android        # o: npx expo run:ios (macOS)

# Alternativa con EAS (sin Android Studio local)
npx eas build --profile development --platform android
```

Después de instalar el development build:

```bash
npm start                   # expo start --dev-client
```

> `npx expo start` con Expo Go **no** es compatible con esta app por SQLCipher.

### APK automático en GitHub (sin Android Studio)

El repositorio incluye `.github/workflows/android.yml`:

- Se ejecuta al hacer push a `main` o manualmente desde **Actions → Compilar APK Android → Run workflow**.
- Instala dependencias, genera `android/` con `expo prebuild` (SQLCipher incluido), compila `assembleRelease` y publica el APK en **Releases** (`v1.0.0`) y como artefacto `nursi-apk`.
- El APK se firma con la keystore de depuración de Expo: sirve para instalar en el teléfono y probar, **no para Google Play**.
- Para producción usa `eas build --profile production` con tu propia keystore.

### Pruebas y tipos

```bash
npm run test:logic   # compila la lógica pura y corre 71 pruebas
npm run typecheck    # tsc --noEmit (requiere npm install completo)
```

---

## Estructura

```
app/                    Rutas de Expo Router
  _layout.tsx           Fuentes, hidratación, Stack y overlay de PULSI
  index.tsx             Compuerta: onboarding o inicio
  onboarding.tsx        3 pasos: bienvenida, rol/tema, nombre
  (tabs)/               Inicio, Aprender, Herramientas, Biblioteca, Mi espacio
  materia/[slug].tsx    Detalle de materia y examen
  leccion/[id].tsx      Lección por bloques con progreso y XP
  examen/[quizId].tsx   Examen con retroalimentación y temas débiles
  tarjetas.tsx          Repaso espaciado (SM-2 simplificado)
  calculadora/          Calculadora dinámica y guardados
  biblioteca/[tipo]/    Listas y fichas de medicamentos, enfermedades,
                        procedimientos y escalas
  buscar.tsx            Búsqueda global local (sin acentos)
  logros.tsx            Logros, nivel y XP
  favoritos.tsx         Favoritos resueltos por tipo
  apuntes.tsx           Notas propias con materia y etiquetas
  practicas.tsx         Bitácora de prácticas y procedimientos
  tareas.tsx            Lista de tareas con prioridad y fecha
  respaldos.tsx         Respaldo local, exportar/restaurar .nursibak
  configuracion.tsx     Perfil, tema, texto, movimiento, hápticos, privacidad
components/             PULSI (SVG + Reanimated), kit UI, celebración
content/                Contenido educativo tipado y referencias
database/               Esquema, migraciones, seed y repositorios
modules/calculators/    Definiciones y fórmulas clínicas puras
backup/                 Snapshot personal, cripto y motor de respaldos
security/keys.ts        Clave de 32 bytes en SecureStore
stores/                 Zustand: perfil, preferencias y cola de PULSI
theme/                  Paletas claro/oscuro, tipografía y espaciado
utils/                  Fechas locales, formato, validación, nivel, hápticos
tests/                  Pruebas de lógica (Node test runner)
design/                 Previews del icono y de PULSI
```

---

## Seguridad y privacidad

- **Base cifrada**: SQLCipher con clave aleatoria de 32 bytes guardada en `expo-secure-store`. La app abre la base con `PRAGMA key` a través de `expo-sqlite`.
- **Sin respaldo del sistema**: `android.allowBackup: false` para que la base cifrada no se copie fuera del entorno seguro de la app.
- **Sin red**: no hay cuentas, sincronización, analítica, publicidad ni llamadas a servidores. El único uso de internet es el que tú decidas al compartir un archivo exportado.
- **Contenido separado de datos personales**: las tablas educativas se reinstalan desde el paquete; las tablas personales llevan `profile_id` y se eliminan en cascada.
- **Migraciones seguras**: antes de migrar una base con datos se crea un respaldo local verificado (`integrity_check`). Si el respaldo falla, no se migra.
- **Respaldo local**: copia consistente de la base cifrada, verificada y rotativa (se conservan los últimos 2).
- **Exportación portátil `.nursibak`**: snapshot de tablas personales cifrado con **XChaCha20-Poly1305** y clave derivada con **PBKDF2-SHA256, 210 000 iteraciones**; incluye salt, nonce, metadatos y SHA-256 del archivo.
- **Restauración**: primero descifra y valida el archivo (si la contraseña es incorrecta o está dañado, no toca nada), luego crea un respaldo local previo y sustituye solo las tablas personales dentro de una transacción.
- **Límites honestos**:
  - Un respaldo guardado en el mismo teléfono no protege contra robo, pérdida o daño del dispositivo. Exporta el `.nursibak` fuera del teléfono.
  - La contraseña del `.nursibak` no se guarda ni se puede recuperar.
  - Si el dispositivo está comprometido (root/jailbreak, malware con acceso al almacenamiento seguro), ninguna app puede garantizar secreto absoluto.
  - El contenido educativo no sustituye protocolos institucionales, guías vigentes ni juicio clínico. Verifica dosis, presentaciones y contraindicaciones en fuentes oficiales.

---

## Contenido incluido

- **11 materias**: anatomía, fisiología, farmacología, fundamentos, NANDA-NIC-NOC, CIEYE, urgencias, pediatría, geriatría, salud pública y procedimientos.
- **14 lecciones** con objetivos, conceptos clave, ejemplo y bloques de contenido; cada lección tiene su quiz y tarjetas.
- **Biblioteca clínica**: 12 medicamentos con indicaciones, mecanismo, reacciones adversas, precauciones, interacciones, cuidados de enfermería y contraindicaciones; 8 enfermedades; 8 procedimientos; 4 escalas (Glasgow, Braden, APGAR, EVA).
- **13 calculadoras**: goteo, dosis, IMC, superficie corporal, agua libre, corrección de sodio, Glasgow, Braden, APGAR, EVA, etc., con validación y guardado local.
- **33 referencias** con fuente y año, enlazadas a fichas y lecciones.
- **12 logros** con XP por lección, examen, tarjeta, apunte, práctica, tarea, cálculo y actividad diaria.

El contenido es material de repaso; las fichas muestran su fecha de revisión y sus referencias.

---

## Modelo de datos (resumen)

- **Contenido**: `subjects`, `lessons`, `topics`, `questions`, `quizzes`, `flashcards`, `medications`, `contraindications`, `diseases`, `procedures`, `clinical_scales`, `references`, `achievements`, `content_versions`.
- **Personales**: `local_profile`, `preferences`, `app_settings`, `quiz_attempts`, `study_progress`, `flashcard_progress`, `calculator_history`, `saved_calculations`, `clinical_records`, `practice_logs`, `notes`, `favorites`, `earned_achievements`, `tasks`, `backup_history`, `schema_versions`.

Migraciones versionadas (`database/schema.ts`) y seed idempotente con UPSERT (`database/seed.ts`). El seed nunca usa `INSERT OR REPLACE` para no borrar avance ni favoritos.

---

## Build de producción

```bash
npx eas build --profile production --platform android
npx eas build --profile production --platform ios
```

`eas.json` incluye perfiles `development` (APK + development client), `preview` (APK interno) y `production`.

Antes de publicar:

1. Revisa `app.json` (`version`, `android.package`, `ios.bundleIdentifier`).
2. Confirma que el build nativo tenga SQLCipher (`expo-build-properties` ya está configurado).
3. Firma el APK/AAB con tu keystore y conserva las credenciales fuera del repositorio.
4. Prueba en dispositivos reales: crear perfil, completar una lección, examen, tarjetas, exportar y restaurar un respaldo.

---

## Notas de desarrollo

- **Rutas tipadas**: `app.json` activa `experiments.typedRoutes`. Usa objetos `router.push({ pathname, params })`; en enlaces dinámicos provenientes de datos, castea a `Href`.
- **Tema**: `useTheme()` devuelve colores, radios, espacios, fuentes y `textScale`; respeta `reduceMotion` para animaciones.
- **Fechas**: claves locales con `utils/dates.ts` (`localDateKey`, `localDateKeyToIso`), no UTC directo, para evitar desfases de día.
- **Logros/XP**: las operaciones devuelven `newlyEarned`; las pantallas encolan la celebración con `usePulsiStore.celebrate`.
- **Errores**: los repositorios lanzan `Error` con mensajes en español; las pantallas muestran `InfoNote`/`ErrorState` y nunca inventan datos.

## Licencia y uso

Proyecto privado de uso educativo. El contenido clínico debe revisarse y adaptarse a los protocolos de tu institución antes de usarlo en la práctica.
