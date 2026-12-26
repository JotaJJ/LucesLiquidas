# Luces líquidas

Proyecciones psicodélicas que reaccionan a la música por el micrófono del móvil. Para TV o proyector.

- **App:** https://jotajj.github.io/LucesLiquidas/
- 19 estilos por época, de los años 50 a hoy.
- Bajos, medios, agudos y voz mueven cosas distintas y se regulan por separado.
- En ordenador, con Chrome o Edge, también puede seguir el audio de una pestaña o del equipo, sin micro.
- El sonido se analiza en el propio aparato: no se graba ni se envía.

## Tres hojas

- **Preparar:** estilo, ajustes propios y cómo reacciona a la música (fuerza, umbral y caída de cada canal, movimiento propio). Con todo a cero, la imagen se queda quieta.
- **Directo:** mezcla con disparo a mano, solo y silencio; congelar, negro, limpiar, escenas.
- **Sesión:** escenas guardadas que se suceden solas; el cambio espera al siguiente golpe grave.

En ordenador, **Ventana para el proyector** muestra solo la imagen. Teclas: 1-4 disparan los canales, espacio congela, B negro, N siguiente escena, L limpiar, F pantalla completa.

**Mando a distancia:** el ordenador muestra un código QR y el móvil que lo lee se convierte en el panel. Usa [PeerJS](https://peerjs.com) (carpeta `lib/`): su servicio público solo presenta a los dos aparatos; después los ajustes van cifrados y directos entre ellos. No se envía sonido ni imagen.

## Probar en el ordenador

El micrófono solo funciona en `https` o en `localhost`:

```
python3 -m http.server 8000
```

Luego abre http://localhost:8000

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Los estilos visuales, la reacción a la música y los mandos |
| `oreja.js` | El motor que escucha: golpes, notas, pulso, intensidad y voz, en su propio hilo de audio |
| `sw.js` | Funcionamiento sin conexión |
| `manifest.webmanifest`, `iconos/` | Instalación en el móvil |
| `fuentes/` | Letras incluidas (Google Fonts, licencia OFL) |

## Añadir un estilo

En `index.html`, la lista `SC` tiene un elemento por estilo: `d` es la época (0 = 50s … 5 = Hoy), `n` el nombre y `g` el código GLSL con `vec3 scene(vec2 p)`.

Valores que llegan de la música: `L`, `M`, `H` (nivel de bajos, medios y agudos), `B`, `N`, `J` (golpe de cada banda), `C` (cuenta de golpes graves), `F[16]` (espectro) y `T` (tiempo).

`VZ` es la fuerza de la voz (detección aproximada de una melodía afinada en la zona del canto) y `voz` en cada estilo regula su efecto general de color y luz. Los ajustes llegan al dibujo suavizados con `sua()`; `val()` da el valor exacto.

También `V` (niveles lentos de las tres bandas) e `Y` (segundos). Opciones por estilo: `m` (música a la que acompaña), `z` (zoom con los graves), `w` (ondulación con los medios), `h` (giro de color) y `mano`.

Ajustes propios de cada estilo: `aj` (deslizadores) y `gr` (interruptores de reacción a los graves). Llegan al código GLSL en `U[0]`, `U[1]`… en ese orden. `zoom: 0` deja el acercamiento sin conectar de serie y `capas` indica cuántos lienzos superpuestos usa. `tintas: 1` añade el selector de colores y de fondo (listas `TIN` y `FON`). `op` son interruptores de opciones (tras `gr` en `U`), `tdef` y `fdef` los colores y el fondo de serie. `luz: 1` hace que el lienzo sume luz en vez de tapar. `com` son las combinaciones de serie; las que guarda cada persona quedan en su navegador.

Los estilos con `mano` (Goteo, Collage) pintan sobre un lienzo con memoria: cada golpe de la música añade pintura o recortes. Sus gestos están en `MANO`.

Al publicar un cambio, sube el número de `VER`: se ve al final del panel.

Aviso: evita destellos a pantalla completa; pueden afectar a personas con epilepsia fotosensible.

## Matriz de conexiones

Cada estilo tiene una tabla que decide qué sonido mueve qué (Preparar y Directo, «Conexiones»). Columnas (`FU`): bombo, caja, platillos, notas graves, medias y agudas, voz, intensidad y pulso. Filas: los cuatro movimientos propios del estilo (`de: [...]` en `SC`; si falta, `FD`) y cinco efectos comunes (`FX`: acercamiento, color, brillo, giro y velocidad).

- `serie()` da las conexiones de serie. Los cambios se guardan por estilo en `st.x[estilo]` con claves como `k0B` (fila 0, bombo), también en las escenas.
- `enruta()` calcula en cada fotograma las salidas `sa` (ya con los volúmenes aplicados), los golpes repartidos `disp` y los efectos `fx`. Los estilos leen de ahí, nunca del oído `au` directamente.
- En el código GLSL los uniformes no cambian: `L`/`B` son la fila 1, `M`/`N` la 2, `H`/`J` la 3 y `VZ` la 4. `F[16]` sigue siendo el espectro tal como suena.
