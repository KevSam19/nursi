<div align="center">

<img src="assets/images/pulsi-splash.png" alt="PULSI, la mascota de NURSI" width="160" />

# 🩺 NURSI

### Enfermería en tus manos

**App móvil de estudio y práctica de enfermería, 100 % offline y en español de México.**
Sin cuentas, sin servidores, sin anuncios y sin telemetría: todo vive en tu teléfono.

![Versión](https://img.shields.io/badge/versi%C3%B3n-1.2.1-0B3B4A?style=for-the-badge)
![Plataforma](https://img.shields.io/badge/plataforma-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white)
![Offline](https://img.shields.io/badge/100%25-offline-2E7D6B?style=for-the-badge)
![Idioma](https://img.shields.io/badge/idioma-espa%C3%B1ol%20(M%C3%A9xico)-C8102E?style=for-the-badge)
![Uso](https://img.shields.io/badge/uso-educativo-6A5ACD?style=for-the-badge)

### 📥 [Descargar NURSI 1.2.1 para Android (APK)](https://github.com/KevSam19/nursi/releases/download/v1.2.1/nursi-1.2.1.apk)

*APK compilado automáticamente en GitHub Actions. Está firmado con la firma de depuración de Expo: sirve para instalar y probar en tu teléfono, **no** para Google Play.*

</div>

---

## ✨ ¿Qué es NURSI?

NURSI reúne en una sola app lo que una estudiante o enfermera necesita para estudiar y practicar: academia con lecciones y exámenes, biblioteca clínica con referencias, 13 calculadoras, tarjetas de memoria con repaso espaciado, apuntes, registro de prácticas, tareas y logros con XP. La mascota **PULSI** acompaña tu avance con 10 expresiones.

Todo funciona **sin internet** y tus datos personales se quedan en el propio teléfono, en una base SQLite con **SQLCipher** (el cifrado se verifica en dispositivo; ver [Seguridad y privacidad](#-seguridad-y-privacidad)).

## 🆕 Novedades de la versión 1.2.0

- 🎨 **Inicio rediseñado** con panel de progreso de alto contraste y jerarquía visual más clara.
- 🫧 **PULSI renovado**: acabado más pulido, detalles clínicos, iluminación por capas y halo animado.
- 🧭 **Barra de navegación inferior flotante**, con mayor separación y elevación visual.
- 🌗 Se conserva el **modo claro/oscuro** y la opción de **reducir el movimiento**.
- ✅ El APK se compila automáticamente en GitHub Actions y se publica en Releases.

## 🧰 Funciones

| Sección | Qué incluye |
|---|---|
| 🎓 **Academia** | 11 materias, 14 lecciones con objetivos, conceptos clave y bloques de contenido; cada lección trae su quiz y sus tarjetas. |
| 📝 **Exámenes** | 25 exámenes y 42 preguntas con retroalimentación y detección de temas débiles. |
| 📚 **Biblioteca clínica** | 12 medicamentos, 8 enfermedades, 8 procedimientos y 4 escalas (Glasgow, Braden, APGAR y EVA), con 33 referencias con fuente y año. |
| 🧮 **Calculadoras** | 13 calculadoras clínicas: goteo, dosis, IMC, superficie corporal, agua libre, corrección de sodio, Glasgow, Braden, APGAR, EVA y más, con validación y guardado local. |
| 🃏 **Tarjetas de memoria** | 58 tarjetas con repaso espaciado (SM-2 simplificado) para memorizar sin aburrirte. |
| 🏆 **Logros y XP** | 12 logros, racha diaria y nivel por lección, examen, tarjeta, apunte, práctica, tarea y cálculo. |
| 🗒️ **Mi espacio** | Apuntes propios, bitácora de prácticas y procedimientos, tareas con prioridad y fecha, y favoritos. |
| 🔎 **Búsqueda global** | Busca en todo el contenido local, sin preocuparte por los acentos. |
| 💾 **Respaldos** | Respaldo local rotativo y exportación portátil cifrada `.nursibak` para llevar tus datos a otro teléfono. |

### 📖 Contenido incluido

- **11 materias**: anatomía, fisiología, farmacología, fundamentos, NANDA-NIC-NOC, CIEYE, urgencias, pediatría, geriatría, salud pública y procedimientos.
- **14 lecciones** y **14 temas**, cada lección con su quiz y tarjetas.
- **Biblioteca clínica**: medicamentos con indicaciones, mecanismo, reacciones adversas, precauciones, interacciones, cuidados de enfermería y contraindicaciones (34 en total); enfermedades, procedimientos y escalas con sus fichas.
- **33 referencias** enlazadas a fichas y lecciones; cada ficha muestra su fecha de revisión.

> El contenido es material de repaso: no sustituye protocolos institucionales, guías vigentes ni el juicio clínico. Verifica dosis, presentaciones y contraindicaciones en fuentes oficiales.

## 📲 Instalar en tu celular (Android)

1. Toca el enlace de descarga: **[nursi-1.2.1.apk](https://github.com/KevSam19/nursi/releases/download/v1.2.1/nursi-1.2.1.apk)**.
2. Abre el archivo descargado. Si Android pide permiso para instalar apps de esta fuente, acéptalo solo para tu navegador o gestor de archivos.
3. Toca **Instalar** y luego **Abrir**.
4. Completa el registro inicial (bienvenida, rol/tema y nombre) y listo: NURSI ya funciona sin internet.

> 💡 El APK está firmado con la firma de depuración de Expo, pensado para instalar y probar. Para publicar en Google Play se necesita una keystore propia (ver la parte técnica).

## 🔐 Seguridad y privacidad

- **Sin red**: no hay cuentas, sincronización, analítica, publicidad ni llamadas a servidores. El único uso de internet es el que tú decidas al compartir un archivo exportado.
- **Base local con SQLCipher**: se activa desde el plugin `expo-sqlite` (`useSQLCipher: true` en `app.json`) y la clave aleatoria de 32 bytes se guarda en `expo-secure-store`. ⚠️ El cifrado real de la base **se verifica en dispositivo**; no lo des por hecho hasta comprobarlo en tu teléfono.
- **Sin respaldo del sistema**: `android.allowBackup: false`, para que la base no se copie fuera del entorno seguro de la app.
- **Contenido separado de datos personales**: las tablas educativas se reinstalan desde el paquete; las personales llevan `profile_id` y se eliminan en cascada.
- **Migraciones seguras**: antes de migrar una base con datos se crea un respaldo local verificado (`integrity_check`); si el respaldo falla, no se migra.
- **Respaldo local rotativo**: copia consistente y verificada de la base; se conservan los últimos 2.
- **Exportación `.nursibak`**: snapshot de tus tablas personales cifrado con **XChaCha20-Poly1305** y clave derivada con **PBKDF2-SHA256 (210 000 iteraciones)**; incluye salt, nonce, metadatos y SHA-256 del archivo.
- **Restauración segura**: primero descifra y valida (si la contraseña es incorrecta o el archivo está dañado, no toca nada), crea un respaldo previo y sustituye solo las tablas personales en una transacción.

**Límites honestos**

- Un respaldo guardado en el mismo teléfono no protege contra robo, pérdida o daño del dispositivo: exporta tu `.nursibak` fuera del teléfono.
- La contraseña del `.nursibak` no se guarda ni se puede recuperar.
- Si el dispositivo está comprometido (root/jailbreak o malware con acceso al almacenamiento seguro), ninguna app puede garantizar secreto absoluto.

## ✅ Estado del proyecto

- ✅ **APK compilando en GitHub Actions**: la versión **1.0.0 ya salió en verde** y se publicó en Releases; la 1.2.1 se compila con el mismo flujo.
- ✅ **71/71 pruebas de lógica** (`node --test`): fórmulas de las 13 calculadoras, validaciones y el contenedor cifrado `.nursibak`.
- ✅ **Migraciones y seed en SQLite real**: 30 tablas, 0 violaciones de llaves foráneas y todo el contenido cargado.
- ✅ **Prueba de humo de repositorios**: perfil, racha y XP, logros, lecciones, exámenes, tarjetas, biblioteca, calculadoras, apuntes, prácticas, tareas y búsqueda global.
- 🔎 **Por verificar en dispositivo**: cifrado SQLCipher real, comportamiento de teclado, hápticos y compartir archivos.

---

## 🛠️ Para desarrolladores

<details>
<summary><strong>Requisitos, arranque local y estructura del proyecto</strong></summary>

### Requisitos

- Node.js 18 o superior y npm.
- Para Android: Android Studio + SDK/emulador, o una cuenta de Expo/EAS.
- Para iOS: macOS con Xcode (o EAS Build).
- **No funciona en Expo Go**: SQLCipher y los módulos nativos requieren un *development build*.

Este repositorio contiene la app completa (código, contenido, assets y pruebas). **No incluye** `node_modules`, `android/` ni `ios/`: se generan al instalar y hacer `prebuild`.

### Instalación y arranque

```bash
npm install

# Genera los proyectos nativos (android/ e ios/) con los config plugins,
# incluido SQLCipher (plugin expo-sqlite). Hazlo después de cambiar
# app.json o dependencias nativas.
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
- Instala dependencias, genera `android/` con `expo prebuild` (SQLCipher incluido vía plugin `expo-sqlite`), compila `assembleRelease` y publica el APK en **Releases** y como artefacto `nursi-apk`.
- La versión de Kotlin está fijada en **1.9.24** (`expo-build-properties` en `app.json`) para que el Compose Compiler sea compatible con el plugin de Kotlin que resuelve React Native 0.76; no la cambies sin verificar la compilación completa.
- El APK se firma con la keystore de depuración de Expo: sirve para instalar y probar, **no para Google Play**.
- Para producción usa `eas build --profile production` con tu propia keystore.

### Pruebas y tipos

```bash
npm run test:logic   # compila la lógica pura y corre 71 pruebas
npm run typecheck    # tsc --noEmit (requiere npm install completo)
```

### Estructura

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

### Modelo de datos (resumen)

- **Contenido**: `subjects`, `lessons`, `topics`, `questions`, `quizzes`, `flashcards`, `medications`, `contraindications`, `diseases`, `procedures`, `clinical_scales`, `references`, `achievements`, `content_versions`.
- **Personales**: `local_profile`, `preferences`, `app_settings`, `quiz_attempts`, `study_progress`, `flashcard_progress`, `calculator_history`, `saved_calculations`, `clinical_records`, `practice_logs`, `notes`, `favorites`, `earned_achievements`, `tasks`, `backup_history`, `schema_versions`.

Migraciones versionadas (`database/schema.ts`) y seed idempotente con UPSERT (`database/seed.ts`). El seed nunca usa `INSERT OR REPLACE`, para no borrar avance ni favoritos.

### Build de producción

```bash
npx eas build --profile production --platform android
npx eas build --profile production --platform ios
```

`eas.json` incluye perfiles `development` (APK + development client), `preview` (APK interno) y `production`.

Antes de publicar:

1. Revisa `app.json` (`version`, `android.versionCode`, `android.package`, `ios.bundleIdentifier`).
2. Confirma que el build nativo tenga SQLCipher (plugin `expo-sqlite` con `useSQLCipher: true`) y verifícalo en un dispositivo real.
3. Firma el APK/AAB con tu keystore y conserva las credenciales fuera del repositorio.
4. Prueba en dispositivos reales: crear perfil, completar una lección, examen, tarjetas, exportar y restaurar un respaldo.

### Notas de desarrollo

- **Rutas tipadas**: `app.json` activa `experiments.typedRoutes`. Usa objetos `router.push({ pathname, params })`; en enlaces dinámicos provenientes de datos, castea a `Href`.
- **Tema**: `useTheme()` devuelve colores, radios, espacios, fuentes y `textScale`; respeta `reduceMotion` para animaciones.
- **Fechas**: claves locales con `utils/dates.ts` (`localDateKey`, `localDateKeyToIso`), no UTC directo, para evitar desfases de día.
- **Logros/XP**: las operaciones devuelven `newlyEarned`; las pantallas encolan la celebración con `usePulsiStore.celebrate`.
- **Errores**: los repositorios lanzan `Error` con mensajes en español; las pantallas muestran `InfoNote`/`ErrorState` y nunca inventan datos.

</details>

---

<div align="center">

**NURSI 1.2.1** · Hecha con 💙 para estudiantes y personal de enfermería

Proyecto privado de uso educativo. El contenido clínico debe revisarse y adaptarse a los protocolos de tu institución antes de usarlo en la práctica.

</div>
