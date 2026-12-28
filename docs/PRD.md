# PRD — Tu Puzzle (Versión 1 / MVP)

## 1. Resumen del negocio y objetivo de la V1
**Tu Puzzle** es un emprendimiento que fabrica rompecabezas personalizados entregados en cajas de madera grabadas/impresas. Actualmente venden principalmente por Instagram y Tiendanube, gestionando fotos y frases de forma manual por chat (donde las imágenes se comprimen y pierden calidad).

**Objetivo de la V1:**
Construir una Web App de libre acceso, *mobile-first* y con costo operativo de **$0/mes** (planes gratuitos de Vercel y servicio de email), que funcione como extensión directa de Tiendanube (vinculada desde el menú principal y banners, ej. `disena.tupuzzle.com.ar`):
- Permite al cliente armar su rompecabezas y ver cómo queda la tapa de su caja de madera en tiempo real, sin necesidad de escribirles por chat.
- Al confirmar, genera un **código de referencia único de diseño** (sin base de datos), envía al taller (`tupuzzlefoto@gmail.com`) la foto recortada a la proporción exacta con sangrado y sin compresión lista para Illustrator, y redirige al cliente directo al carrito de Tiendanube para pagar.

---

## 2. Flujo completo del usuario (paso a paso)

1. **Ingreso:** El usuario entra desde Tiendanube (botón "Diseñá tu Puzzle" en el menú o banner principal), Instagram o WhatsApp (debe funcionar fluido dentro de los navegadores internos de Instagram y WhatsApp).
2. **Selección de producto:** Elige el tamaño/cantidad de piezas del rompecabezas y la orientación (horizontal o vertical).
3. **Edición de foto:**
   - Sube una imagen desde su dispositivo.
   - Ajusta el encuadre mediante gestos táctiles o controles (arrastre, zoom, rotación).
   - Visualiza las líneas del troquel (SVG superpuesto) como referencia ilustrativa.
   - Si el recorte actual cae por debajo del `minDpi` configurado, ve una alerta clara y reactiva de baja resolución.
4. **Personalización de la caja de madera:**
   - Escribe una frase, nombre o fecha (con límite real de caracteres).
   - Elige entre las tipografías permitidas y, opcionalmente, **1 ícono/dibujo SVG monocromático** de una galería cerrada en una posición predefinida (ej. arriba o abajo del texto).
   - Ve la vista previa en vivo sobre una foto frontal limpia de la caja de madera (simulando grabado/impresión con `mix-blend-mode: multiply`).
5. **Confirmación y pago (jerarquía clara):**
   - **Acción principal — "Confirmar diseño e ir a pagar":**
     - El cliente completa un formulario corto: **Nombre y Apellido**, **Email**, **WhatsApp** y **`@usuario` de Instagram** (opcional).
     - Al confirmar, se muestra estado de carga, se deshabilita el botón para evitar duplicados y se genera el código de referencia `TP-DDMM-XXXX` (día/mes + 4 caracteres alfanuméricos sin caracteres ambiguos como `O, 0, I, 1, L`).
     - La app exporta la foto recortada con sangrado (desde la imagen original) y la envía por API Route a `tupuzzlefoto@gmail.com` junto con el código de referencia, los datos del cliente, la frase, el ícono elegido y una captura ligera de la tapa de la caja.
     - Una vez confirmado el envío del email, muestra brevemente el código `TP-DDMM-XXXX` y redirige automáticamente mediante `window.location.href` al `tiendanubeCartUrl` correspondiente al tamaño elegido (con el producto ya cargado en el carrito) para que pague directo sin tener que escribirles.
   - **Opción secundaria discreta (transferencia / dudas):**
     - Debajo del botón principal o en la pantalla de confirmación: *"¿Preferís pagar por transferencia o tenés alguna duda? Escribinos por WhatsApp"*.
     - Abre WhatsApp con un mensaje prearmado que incluye el código `TP-DDMM-XXXX` y el tamaño elegido para terminar la compra por transferencia.
   - **Opción para curiosos — "Descargar vista previa":**
     - Permite descargar una imagen ligera (con marca de agua de Tu Puzzle) para compartir con familiares o amigos, **sin enviar ningún email** al taller.

---

## 3. Especificaciones técnicas y de producto

### 3.1. Plantillas de producto (Config-driven)
Todos los tamaños y variantes deben definirse exclusivamente en `src/config/products.ts` usando los tipos de `src/types/product.ts`:
- `id`, `name`, `category` (`"puzzle"` en V1).
- `dimensionsMm`: `{ width: number; height: number }` *(usar valores placeholder realistas hasta recibir las medidas exactas del cliente, ej. 35 piezas, 70 piezas, etc.)*.
- `bleedMm`: margen de sangrado en milímetros para corte/impresión.
- `minDpi`: resolución mínima recomendada (ej. `150` o `300`).
- `aspectRatio`: proporción derivada o explícita (soportando rotación horizontal/vertical).
- `overlaySvgPath`: ruta al SVG del troquel para la vista previa (opcional).
- `tiendanubeCartUrl`: URL directa al carrito de Tiendanube para esa variante.
- `customFields`: configuración de la caja de madera (límite de caracteres, fuentes permitidas, lista `allowedIcons` con SVG monocromáticos).

### 3.2. Editor de imagen y alertas de resolución
- Respetar la orientación **EXIF** real de fotos tomadas con celulares.
- Mostrar aviso discreto de *"Vista previa ilustrativa"* (puede existir una diferencia mínima de milímetros en producción real).
- Calcular el **DPI efectivo** en base a los píxeles del área recortada real divididos por las dimensiones físicas en pulgadas del producto elegido.
- Liberar memoria (`URL.revokeObjectURL`) al cambiar de imagen o desmontar componentes.

### 3.3. Caja de madera
- Foto frontal y limpia de la caja como fondo del preview *(usar placeholder hasta recibir la foto definitiva)*.
- Bloquear o filtrar emojis nativos del teclado del celular en el input de texto, indicando usar los íconos disponibles.
- Posición fija del ícono opcional (sin drag-and-drop libre).

### 3.4. Código de referencia, exportación y envío de emails
- **Código de referencia:** Formato `TP-DDMM-XXXX` (ej. `TP-2812-K4M9`), generado en el servidor al recibir el pedido usando un alfabeto seguro sin caracteres confusos (`23456789ABCDEFGHJKMNPQRSTUVWXYZ`). Si el usuario no concreta la compra, el taller simplemente descarta el email.
- **Exportación:** Procesar siempre desde la **imagen original sin comprimir**, aplicando exactamente las coordenadas de encuadre, zoom, rotación y el **margen de sangrado (`bleedMm`)**.
- **Sin guías quemadas:** Nunca incluir el SVG del troquel ni marcos visuales en el archivo final enviado a imprimir.
- **Formato y límite de Vercel:** Exportar en **JPEG de alta calidad (`0.92` a `0.95`)** y validar que el payload total sea **menor a 4 MB** antes de enviarlo a `/api/` (límite estricto de Vercel: 4.5 MB).
- **Email:** Destino `tupuzzlefoto@gmail.com` vía servicio transaccional (Resend en plan gratuito: 3.000 mails/mes, 100/día). Debe incluir:
  - Asunto identificable: `[TP-DDMM-XXXX] Nuevo diseño - {Tamaño} - {Nombre}`.
  - Cuerpo con código de referencia, datos del cliente, tamaño, orientación, frase exacta, tipografía e ícono seleccionado.
  - Adjuntos: foto final lista para Illustrator + vista previa ligera de la tapa de la caja.

---

## 4. Fuera del alcance de la V1 (NO implementar)
Para evitar sobre-ingeniería y mantener el costo en $0/mes, queda **explícitamente excluido**:
- Base de datos (Firebase, Supabase, PostgreSQL, etc.) y almacenamiento persistente en la nube.
- Cuentas de usuario, login o historial de pedidos.
- Integración con la API de Tiendanube (OAuth, webhooks, carga de archivos dentro del panel de Tiendanube).
- Panel administrativo interno del taller o generador automático de plantillas PDF para impresión.
- Numeración correlativa estricta vinculada al sistema interno del taller (`Rxxxx` sigue siendo asignado manualmente al concretar la venta).
- Otros productos/juegos (Memotest, Dominó).
- Editor libre tipo Canva para la caja (múltiples dibujos, arrastrar o redimensionar íconos).