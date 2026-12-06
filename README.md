# EcoBusiness AI

Sistema web para pequeños comercios: registra las ventas de cada semana, pronostica la demanda
(**EcoPredict**), sugiere cuánto comprar y simula precios (**PrecioSmart**).
Está hecho solo con **HTML, CSS y JavaScript**. No necesita instalar nada para usarlo.

## Qué hay en cada carpeta

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Todo el contenido de la página: textos, carátula, secciones. |
| `css/styles.css` | El diseño: colores, letras, tamaños y formas. |
| `js/engine.js` | Las fórmulas del informe (pronóstico, compra, elasticidad, ingreso, margen). |
| `js/stats.js` | Las fórmulas de Probabilidad y Estadística 2 (normal, Poisson, binomial, intervalos, pruebas, muestreo). |
| `js/charts.js` | Dibuja los gráficos (líneas, áreas y barras). |
| `js/views.js` | Las ventanas nuevas: Riesgo, Inferencia, Distribuciones y Muestreo. |
| `js/app.js` | Hace funcionar las pantallas y guarda los datos. |
| `img/` | Logo, escudo de la facultad, olas decorativas e ícono de la pestaña. |
| `tests/engine.test.js` | Comprueba que las fórmulas dan los números del informe. |
| `tests/stats.test.js` | Comprueba las fórmulas estadísticas con ejemplos de las guías de la materia. |
| `render.yaml` | Opcional, para Render. Puedes ignorarlo. |

---

## Parte 1. Abrirlo en Visual Studio Code

1. **Descomprime** el .zip: clic derecho sobre el archivo → **Extraer todo…** → **Extraer**.
2. Abre **Visual Studio Code**.
3. Arriba a la izquierda: **Archivo → Abrir carpeta…** (*File → Open Folder*).
4. Elige la carpeta `ecobusiness-ai`, la que tiene **directamente adentro** el archivo `index.html`.
   Si pregunta si confías en los autores, responde que sí.
5. Instala **Live Server** (solo la primera vez):
   - Clic en el ícono de cuadritos de la barra izquierda (*Extensiones*).
   - Escribe `Live Server`, elige la de **Ritwick Dey** y pulsa **Instalar**.
6. Vuelve a los archivos (ícono de dos hojas), haz clic derecho en `index.html` → **Open with Live Server**.
7. Se abre tu navegador con la página. Listo.

**Para apagarlo:** clic en `Port: 5500`, abajo a la derecha en VS Code.

### Cómo mover los gráficos 3D

| Para | Haz esto |
|---|---|
| Girar (360°) | Mantén el clic sobre el gráfico y arrastra |
| Acercar | Botón **+**, rueda hacia arriba, flecha ↑ o tecla **W** |
| Alejar | Botón **−**, rueda hacia abajo, flecha ↓ o tecla **S** |
| Volver a como estaba | Botón **Centrar** |
| Ver el gráfico plano (otras pantallas) | Botón **Ver en 2D** |

La rueda y las teclas actúan sobre el gráfico que está bajo el mouse. Fuera de él, la página baja normal.
En la portada, **mantén presionado** el botón para predecir y **baja** para que el gráfico se separe y se arme.

### Si algo falla

| Qué pasa | Qué hacer |
|---|---|
| No aparece "Open with Live Server" | Cierra y vuelve a abrir VS Code. |
| Ves una lista de carpetas en vez de la página | Abriste la carpeta equivocada: repite el paso 4. |
| Ves los textos pero no el 3D | Usa Chrome o Edge actualizado y activa la "aceleración por hardware" del navegador. |
| Ves la versión anterior | Pulsa `Ctrl + F5`. |
| El 3D va lento | Conecta el cargador y cierra otras pestañas. |

**Antes de exponer**, pruébalo en la computadora que vas a usar. Sin internet funciona igual; solo puede cambiar la letra.

### Archivos del 3D

| Archivo | Para qué sirve |
|---|---|
| `js/hero3d.js` | El gráfico 3D. Arriba están los textos de las etiquetas, los colores y la cámara. |
| `css/portada.css` | El diseño de la portada y de los gráficos 3D. |
| `js/charts3d.js` | Convierte los gráficos a 3D. |
| `js/orbit.js` | Girar y acercar con mouse y teclado. |
| `js/vendor/three.min.js` | La librería de 3D (Three.js). No se edita. |

---

## Novedades de esta versión (Probabilidad y Estadística 2)

Se agregaron cuatro ventanas nuevas en el menú y algunos cambios en las anteriores:

| Ventana | Qué hace |
|---|---|
| **Riesgo** | Reserva de seguridad con el nivel de servicio que elijas (normal y tabla Z), compra para productos de venta esporádica (Poisson), probabilidad de que se agote (binomial) y plazo incierto del proveedor (uniforme). |
| **Inferencia** | Intervalos de confianza (z y t), comparación de dos grupos de semanas, pruebas de hipótesis (media, proporción y método contra ingenuo) y relación precio-cantidad con covarianza y correlación. |
| **Distribuciones** | Calculadora de binomial, hipergeométrica, Poisson, normal y uniforme, con gráfico, esperanza y varianza. |
| **Muestreo** | Tamaño de muestra, sorteo (simple, sistemático, estratificado y por conglomerados) y demostración del teorema del límite central. |

Otros cambios: **Registro** tiene una columna opcional de precio por semana; **EcoPredict** muestra un rango probable de ventas; **Inicio** tiene una sección con las herramientas; **Proyecto** tiene un capítulo «Fundamentos estadísticos»; y hay un producto de ejemplo nuevo («Jugo de caja») con precios variados. Si ya usabas la versión anterior, tus datos se conservan; para ver el producto nuevo usa «Volver a los ejemplos» en Registro.

---

## Parte 2. Cómo modificar cosas manualmente

La regla es simple: **cambia, guarda con `Ctrl + S` y mira el resultado en el navegador**.
Para encontrar algo rápido usa `Ctrl + F` (buscar en el archivo) o `Ctrl + Shift + F` (buscar en todos).

| Quiero cambiar… | Abre este archivo | Qué hacer |
|---|---|---|
| Nombres y registros del equipo | `index.html` | Busca `EDITA AQUÍ`. Cada persona es una fila `<tr>`. Copia una fila para agregar a otra persona. |
| Docente, materia, sigla, grupo, gestión | `index.html` | Busca `cover-meta` y cambia el texto entre `<dd>` y `</dd>`. |
| Cualquier texto de la página | `index.html` | Busca la frase con `Ctrl + F` y reescríbela. No borres los signos `<` y `>`. |
| Colores | `css/styles.css` | Al inicio, en `:root`. Por ejemplo `--blue: #0050C5;` es el azul de los banners. Cambia el código del color. |
| Tipo de letra | `index.html` y `css/styles.css` | Cambia `Plus Jakarta Sans` por otra fuente de Google Fonts, en el `<link>` de `index.html` y en `--font` de `styles.css`. |
| Logo | carpeta `img/` | Reemplaza `logo.png` (logo completo) y `logo-icon.png` (ícono de la cabecera) por tus archivos, con el mismo nombre. |
| Escudo de la facultad | carpeta `img/` | Reemplaza `ficct_logo.png`. |
| Productos de ejemplo | `js/app.js` | Busca `demoProducts`. Ahí están los tres productos con sus ventas. |
| Cantidad de semanas de prueba, método por defecto | `js/app.js` | Busca `defaultEco`. |
| Textos y ejemplos de las ventanas nuevas | `js/views.js` | Cada ventana es un bloque con su nombre (`RIESGO`, `INFERENCIA`, `DISTRIBUCIONES`, `MUESTREO`). Busca la frase con `Ctrl + F`. |
| Fórmulas estadísticas | `js/stats.js` | Cada función tiene su nombre claro (`safetyStock`, `ciMean`, `testMean`…). |
| Fórmulas económicas | `js/engine.js` | Cada fórmula tiene un comentario. Después de cambiar algo, corre la prueba (abajo). |

**Probar que las fórmulas siguen bien (opcional).** Si tienes Node.js instalado, abre la terminal de
VS Code (`Ctrl + ñ`) y escribe `node tests/engine.test.js` y luego `node tests/stats.test.js`. Deben decir «Todas las pruebas…».

**Si algo se rompe:** en VS Code usa `Ctrl + Z` para deshacer, o vuelve a descomprimir el zip original.
Con GitHub (Parte 3) siempre queda guardada la versión anterior.

---

## Parte 3. Subirlo a Render para verlo desde cualquier dispositivo

Render publica tu página con un enlace como `https://ecobusiness-ai.onrender.com`.
Para un sitio de solo HTML, CSS y JavaScript, Render lo ofrece como **Static Site** (sitio estático)
y tiene plan gratuito. Render toma tus archivos desde **GitHub**, así que primero se suben allí.

### A. Subir los archivos a GitHub

1. Entra a <https://github.com> y crea una cuenta (o inicia sesión).
2. Arriba a la derecha pulsa **+ → New repository**.
3. En *Repository name* escribe `ecobusiness-ai`. Elige **Public** o **Private** (Render funciona con ambos).
4. Pulsa **Create repository**.
5. En la página siguiente pulsa el enlace **uploading an existing file**.
6. Abre la carpeta `ecobusiness-ai` en tu computadora, selecciona **todo lo que hay dentro**
   (`index.html`, `css`, `js`, `img`, `tests`, etc.) y arrástralo a la ventana de GitHub.
   > Importante: arrastra el **contenido** de la carpeta, no la carpeta misma.
   > `index.html` debe quedar en la primera página del repositorio.
7. Abajo pulsa **Commit changes**.

*(Si ya usas Git, también sirve esto en la terminal, dentro de la carpeta:)*
```bash
git init
git add .
git commit -m "EcoBusiness AI"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/ecobusiness-ai.git
git push -u origin main
```

### B. Publicarlo en Render

1. Entra a <https://render.com> y pulsa **Get Started**. Elige **Sign in with GitHub** y acepta los permisos.
2. En el panel pulsa **New +** y elige **Static Site**.
3. Elige tu repositorio `ecobusiness-ai`. Si no aparece, pulsa **Configure account** y dale acceso a ese repositorio.
4. Llena los datos así:

   | Campo | Qué poner |
   |---|---|
   | Name | `ecobusiness-ai` (será parte del enlace) |
   | Branch | `main` |
   | Root Directory | déjalo vacío |
   | Build Command | déjalo vacío (no hay nada que compilar) |
   | Publish Directory | `.` (un punto) |

5. Pulsa **Create Static Site**.
6. Espera uno o dos minutos hasta ver **Live** en verde. Arriba aparece tu enlace
   `https://ecobusiness-ai.onrender.com`. Ábrelo desde tu celular, tablet o computadora.

### C. Cómo actualizarlo después

1. Cambia lo que quieras en VS Code y guarda.
2. En la página de tu repositorio en GitHub pulsa **Add file → Upload files**, arrastra los archivos
   cambiados y pulsa **Commit changes**. (Con Git: `git add .`, `git commit -m "cambios"`, `git push`.)
3. Render detecta el cambio y publica la versión nueva solo, en uno o dos minutos.

---

## Cosas que conviene saber

- **Los datos se guardan en cada navegador, no en la nube.** Si registras ventas en tu computadora,
  no aparecen solas en tu celular. Para pasarlas: en **Registro → Copia de seguridad** descarga la copia
  y cárgala en el otro dispositivo.
- **La página será pública.** Cualquiera con el enlace verá la carátula, incluidos los números de registro.
  Si no quieres mostrarlos, bórralos de `index.html` (busca `EDITA AQUÍ`).
- **Tipografía.** Las letras se descargan de Google Fonts, por eso se ven mejor con internet.
  Sin internet todo funciona igual, con letras del sistema.
- **Los productos de ejemplo son hipotéticos.** Provienen de los ejemplos del informe (Apéndice C y Tabla 3).
- **Siguiente paso natural.** El informe plantea un servidor con Python y Flask y una base de datos.
  Con eso los datos se compartirían entre dispositivos. Este prototipo reutiliza `js/engine.js` como
  modelo de esas reglas de cálculo.
