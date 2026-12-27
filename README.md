# Rutas Pasto

App de los buses urbanos de Pasto que funciona sin internet: 25 rutas, 759 paraderos, horarios, mapa, buscador de viajes y tarifas.

## Usarla
- **Android:** copia `dist/RutasPasto.apk` al celular y ábrelo. No tiene permiso de internet. Está firmado con una clave de pruebas. Esa clave (`android/clave-pruebas.jks`) no está en el repositorio; `crear_apk.py` genera otra si falta, y un APK firmado con otra clave no se instala encima del anterior.
- **Computador:** abre `dist/RutasPasto.html` con doble clic.
- **Web instalable:** publica la carpeta `app/` en un sitio HTTPS. Tras la primera visita funciona sin conexión.

## Direcciones
Acepta «Cra 4ta #10 C1», «Calle 18 # 25-40», «Kr 24 No. 15-62 apto 301» o «Cl 20 con 28», con barrio opcional al final. Ubica el cruce con 526 vías de OpenStreetMap y avanza los metros de la placa; no conoce cada puerta. De 79 paraderos con nombre de cruce, OSM ubicó 66, y 65 de ellos a menos de 150 m. Los otros 13 se toman del propio paradero. Catambuco, Genoy, Jongovito, La Laguna, Gualmatán, Obonuco y Cabrera se tratan aparte porque pueden repetir la numeración de la ciudad.

## Actualizar los datos
1. Reemplaza los CSV de `datos/fuente/` (de github.com/ColombiaTransit/gtfs-pasto, carpeta `data/`).
2. `python herramientas/construir_datos.py`
3. `node --test pruebas/motor.test.js`
4. Cambia `VERSION` en `app/sw.js`, y la tarifa y la fecha de corte en `app/app.js`.
5. `python herramientas/empaquetar.py` y `python herramientas/crear_apk.py`

## Fuentes y límites
- Rutas, paraderos y horarios: app RUTI de AVANTE, recopilada por ColombiaTransit (corte 22 de diciembre de 2026). Ese repositorio no declara una licencia; indica conservar la atribución a AVANTE/RUTI, Cootranur y OpenStreetMap. Pide autorización a AVANTE antes de publicar la app.
- Calles, barrios y lugares: © colaboradores de OpenStreetMap, ODbL.
- Tarifas: Decreto 0302 de 2025 y Decreto 014 de 2026. El Decreto 0024 de 2026 modificó en parte el segundo; falta consultarlo.
- El CSV trae frecuencias estimadas por sus autores. No se usan, porque no son oficiales.
- Domingos de C5: dato posiblemente incompleto. C6, C8, C14, E6 y E7: confirmar operador con AVANTE. C1: tramo del centro distinto en la lámina oficial de 2024.
- Tipografía Archivo, licencia OFL (`app/fuente/LICENCIA-OFL.txt`).
