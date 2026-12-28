# ¿Qué cocino?

App para cargar lo que hay en la heladera (con foto o escribiendo) y saber qué se puede cocinar. Se usa solo o con una heladera compartida entre quienes viven juntos. Se instala en el celular y abre sin internet.

## Conectarla (una sola vez)

En https://supabase.com/dashboard, proyecto `gulaagxuttempjupbfli`, el mismo de Mi Planta:

1. **Base de datos.** *SQL Editor* → pegar todo `base.sql` → *Run*.
2. **Función.** *Edge Functions* → crear una nueva desde el editor con el nombre `cocina`, borrar el ejemplo, pegar todo `servidor/cocina.ts` y publicarla.
   - Mirar la URL: hoy termina en `/functions/v1/smooth-api` (el final lo pone Supabase). Si se crea de nuevo y cambia, corregirlo en `SERVIDOR`, en `js/config.js`.
   - En los ajustes de la función, apagar *Verify JWT*. La función controla el código de la cocina por su cuenta.
3. **Clave de la IA.** Usa el secreto `GEMINI_API_KEY` que ya está cargado para Mi Planta. No hay que hacer nada. Las dos apps comparten el cupo gratis.
4. **Probar.** En la app, *Menú* → *Probar la conexión*.

## Heladera compartida

*Menú* → *Heladera compartida* genera un link. Quien lo abre pone su nombre, contesta cómo come (de todo, vegetariana, vegana, celíaca), instala la app y queda en la misma heladera. Quien tenga el link puede ver y cambiar todo, así que se manda solo a la casa.

Entran hasta 20 heladeras en la base y cada una puede hacer 80 consultas a la IA por día. Los dos números están en `base.sql`.

## Cómo está hecha

- `js/ingredientes.js`: catálogo de alimentos, sinónimos y reemplazos.
- `herramientas/recetas.txt`: las recetas propias. Después de tocarlas: `node herramientas/armar.mjs` y `node herramientas/probar.mjs`.
- `js/logica.js`: qué falta, quién puede comer qué, filtros y cantidades. `js/datos.js`: guardado y sincronización.
- `js/app.js`: pantallas. `js/cocinar.js` y `js/reloj.js`: modo cocina y temporizadores.
- `servidor/cocina.ts`: lee fotos, contesta dudas y busca en Paulina Cocina y El Gourmet. Las páginas se leen sin gastar cupo de la IA; la IA solo ordena lo encontrado.

## Para tener en cuenta

- Las fotos se mandan a la IA de Google y la app no las guarda.
- Las fechas de vencimiento son estimaciones según el alimento.
- Los filtros de alergia miran los ingredientes: no reemplazan leer los envases.
- Los temporizadores suenan con la app abierta. Con el celular bloqueado pueden atrasarse; el modo cocina mantiene la pantalla prendida.

Fotos de Wikimedia Commons (autores en `img/creditos.json`). Tipografías Caprasimo y Karla (OFL).
