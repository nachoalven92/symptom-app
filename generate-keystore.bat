@echo off
echo ===================================================
echo   Generador de Clave de Firma (Keystore) para Google Play
echo ===================================================
echo.
echo Esta clave digital se usa para firmar tu app de Google Play.
echo IMPORTANTE: Guarda una copia de seguridad del archivo generado y tus contrasenas.
echo.

set OUTPUT_DIR=android\app
set KEYSTORE_FILE=%OUTPUT_DIR%\release.keystore
set ALIAS=symptom
set VALIDITY=10000

if exist "%KEYSTORE_FILE%" (
    echo [AVISO] Ya existe un archivo release.keystore en %OUTPUT_DIR%.
    echo Si deseas generar uno nuevo, elimina o renombra el anterior primero.
    pause
    exit /b
)

echo Generando release.keystore...
keytool -genkey -v -keystore "%KEYSTORE_FILE%" -alias %ALIAS% -keyalg RSA -keysize 2048 -validity %VALIDITY%

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ===================================================
    echo Clave creada con exito en: %KEYSTORE_FILE%
    echo Alias: %ALIAS%
    echo ===================================================
) else (
    echo.
    echo Hubo un error al generar el keystore. Asegurate de tener Java instalado.
)

pause
