# ¿Qué cocino?

App para cargar lo que hay en la heladera (con foto o escribiendo) y saber qué se puede cocinar. La comparten dos personas, una vegetariana.

## Conectarla (una sola vez)

En https://supabase.com/dashboard, proyecto `gulaagxuttempjupbfli`, el mismo de Mi Planta:

1. **Base de datos.** *SQL Editor* → pegar todo `base.sql` → *Run*.
2. **Función.** *Edge Functions* → crear una nueva desde el editor con el nombre `cocina`, borrar el ejemplo, pegar todo `servidor/cocina.ts` y publicarla.
   - Mirar la URL: tiene que terminar en `/functions/v1/cocina`. Si Supabase le puso otro final, cambiarlo en `SERVIDOR`, en `js/config.js`.
   - En los ajustes de la función, apagar *Verify JWT*. La función controla el código de la cocina por su cuenta.
3. **Clave de la IA.** Usa el secreto `GEMINI_API_KEY` que ya está cargado para Mi Planta. No hay que hacer nada. Las dos apps comparten el cupo gratis.
4. **Crear la cocina.** Abrir la app, poner los nombres y tocar *Crear nuestra cocina*. Hay lugar para una sola: conviene hacerlo apenas se termina el paso 1. El código que aparece es para la otra persona.

En *Ajustes* → *Probar la conexión* se ve si quedó bien.

Si se pierde el código: en *SQL Editor*, `delete from public.cocinas;` borra la cocina **con todo lo cargado** y permite crear otra.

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
