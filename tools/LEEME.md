# Actualizar el catálogo

1. Descargar de Open Food Facts los productos de Mercadona, Dia y Alcampo (unos 5 minutos):

   ```
   python tools/descargar_off.py
   ```

   Para descargar de nuevo desde cero, borra antes la carpeta `tools/raw`.

2. Clasificar y generar `data/catalog.js`:

   ```
   node tools/generar_catalogo.js
   ```

3. Revisar `tools/revision.csv`: productos ambiguos o sin clasificar. No entran en el catálogo; al escanearlos, la app los consulta en directo y te pide confirmar el tipo.

Para corregir un producto concreto, añádelo a `tools/correcciones.json` (`{ "8480000123456": "queso-fresco" }`, o `null` para excluirlo) y vuelve al paso 2.

Las reglas de clasificación están en `data/classify.js`, y los tipos de alimento y sus sinónimos en `data/foods.js`. La app usa las mismas reglas cuando escaneas algo que no está en el catálogo.

# Tabla para revisión médica

Tras cambiar `data/foods.js`, regenera la tabla imprimible:

```
node tools/generar_tabla.js
```

Se publica en `revision-medica.html` y se abre desde Ajustes.
