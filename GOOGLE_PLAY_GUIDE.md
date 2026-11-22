# 📱 Guía Oficial para Publicar Symptom en Google Play Store

Esta guía detalla los pasos para compilar tu aplicación y subirla a Google Play Console.

---

## 1. Datos Configurados de la App

- **Nombre de la App**: `Symptom`
- **ID de Paquete (Package Name)**: `com.symptom.diario`
- **Versión inicial**: `1.0.0` (Version Code: `1`)
- **Target SDK**: `34` (Cumple con los requisitos obligatorios de Google Play)
- **Tecnología**: Capacitor 6 + React 19 + TanStack Router + Tailwind CSS

---

## 2. Cómo Generar el archivo `.AAB` (Android App Bundle)

Google Play exige el formato `.aab` para todas las aplicaciones nuevas. Tienes 2 opciones para generarlo:

### Opción A: Compilación Automática en GitHub (Recomendada - Sin instalar Android Studio)

Ya hemos configurado un flujo de trabajo de **GitHub Actions** en `.github/workflows/build-android.yml`.

1. Sube este proyecto a tu repositorio de GitHub:
   ```bash
   git init
   git add .
   git commit -m "Transformacion a Android lista para Google Play"
   git branch -M main
   git remote add origin https://github.com/tu-usuario/tu-repositorio.git
   git push -u origin main
   ```
2. Ve a la pestaña **Actions** en tu repositorio de GitHub.
3. Verás que el flujo **"Build Android App (AAB & APK)"** se ejecuta automáticamente.
4. Al terminar (tarda unos 2-3 minutos), haz clic en la ejecución y descarga el artefacto **`symptom-googleplay-release-aab`**.
5. ¡Ese archivo `.aab` es el que subirás directamente a Google Play Console! (También se genera un `.apk` de prueba por si quieres instalarlo directamente en tu teléfono).

---

### Opción B: Compilación en tu ordenador (Local con Android Studio)

Si prefieres compilarlo en tu máquina:

1. **Requisitos**:
   - Tener instalado **Node.js** (versión 20 o superior).
   - Tener instalado **Android Studio** (con Android SDK 34 instalado en el SDK Manager).
2. **Pasos en terminal**:
   ```bash
   npm install --legacy-peer-deps
   npm run build:spa
   npx cap sync android
   ```
3. **Firma y Generación del Bundle**:
   - Ejecuta el script `generate-keystore.bat` (o `keytool`) para generar tu clave digital `release.keystore`.
   - Abre la carpeta `android` en Android Studio:
     ```bash
     npx cap open android
     ```
   - En Android Studio ve al menú:
     **Build > Generate Signed Bundle / APK...**
   - Selecciona **Android App Bundle**, indica la ruta de tu `release.keystore`, tu alias y contraseñas.
   - Selecciona la variante **release** y haz clic en **Finish**.
   - Encontrará tu archivo `.aab` en `android/app/build/outputs/bundle/release/app-release.aab`.

---

## 3. Configuración en Google Play Console

Entra en [Google Play Console](https://play.google.com/console/):

### Paso 1: Crear la Aplicación
1. Haz clic en **Crear aplicación**.
2. Nombre: **Symptom**
3. Idioma predeterminado: **Español (España)**
4. Tipo de aplicación: **Aplicación**
5. Gratuita o de pago: **Gratuita**

### Paso 2: Ficha de Play Store Principal (Store Listing)
- **Descripción breve** (hasta 80 caracteres):
  > *Diario personal y privado de síntomas. Registra tu bienestar y genera informes.*
- **Descripción completa**:
  > *Symptom te permite llevar un registro diario, claro y ordenado de tus síntomas, intensidad, horas de sueño y medicación. Tus datos se guardan de forma 100% privada en tu dispositivo y puedes generar informes completos en PDF para compartir con tu médico en cada consulta.*
- **Elementos gráficos**:
  - **Icono de la app**: PNG de 512x512 px (32 bits, con transparencia).
  - **Gráfico de funciones**: JPEG o PNG de 1024x500 px.
  - **Capturas de pantalla del móvil**: Al menos 2 capturas de pantalla de la app en formato 1080x1920 px (puedes tomarlas con tu teléfono o emulador).

### Paso 3: Sección "Seguridad de los datos" (Data Safety)
Google Play exige declarar qué datos recopila tu app. Al ser una app local-first:
- **¿Tu app recopila o comparte datos de los usuarios?**: **No**. Todos los registros de salud y notas se almacenan únicamente de forma local en el dispositivo del usuario.
- **¿Los datos se transfieren a través de una conexión segura?**: Sí.
- **¿Los usuarios pueden solicitar que se eliminen sus datos?**: Sí, la app cuenta con un botón en "Ajustes" para restablecer y borrar todos los datos locales.

### Paso 4: Política de Privacidad
Google Play exige una URL con la política de privacidad para aplicaciones de salud. Puedes alojar un archivo HTML sencillo en GitHub Pages, Notion o tu propia web con el siguiente contenido:

```markdown
Política de Privacidad de Symptom
Última actualización: [Fecha]

Symptom está diseñada como una aplicación privada y de uso personal:
1. No recopilamos, vendemos ni transferimos a terceros tus datos de salud.
2. Toda la información introducida (síntomas, medicación, notas) reside exclusivamente en el almacenamiento local de tu dispositivo.
3. Los informes generados en PDF son creados localmente y solo se comparten cuando tú decides enviarlos explícitamente a través de las opciones nativas de tu dispositivo.
4. Puedes borrar todos tus registros en cualquier momento desde la sección de Ajustes de la aplicación.
```

---

## 4. Subida del archivo `.aab`

1. En el panel izquierdo de Google Play Console, ve a **Producción** (o **Pruebas cerradas** si deseas probarla primero con un grupo de usuarios).
2. Haz clic en **Crear nueva versión**.
3. Sube el archivo `.aab` generado.
4. Escribe las notas de la versión (por ejemplo: *"Versión inicial de Symptom: registro de bienestar diario e informes para tu médico"*).
5. Haz clic en **Revisar versión** y **Enviar a revisión**.
6. El equipo de Google revisará la app (suele tardar entre 2 y 5 días laborables) y una vez aprobada estará disponible para descargar en todo el mundo.
