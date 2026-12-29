# Roadmap de Implementación — Tu Puzzle (V1)

> Cada tarea debe completarse de forma atómica, verificando `npx tsc --noEmit` y `npm run lint` antes de hacer commit. Al finalizar cada fase, ejecutar `npm run build`.

---

## Fase 1: Setup y configuración de productos
- [x] Limpiar boilerplate inicial de Next.js y configurar paleta base, tipografías y layout principal *mobile-first* (`min-h-dvh`).
- [x] Crear tipos estrictos en `src/types/product.ts` (`ProductTemplate`, `BoxCustomization`, `OrderPayload`, `OrderResponse`, etc.).
- [x] Crear configuración inicial en `src/config/products.ts` con variantes de rompecabezas (medidas placeholder, `bleedMm`, `minDpi`, `tiendanubeCartUrl` y `customFields` con `allowedIcons`).
- [x] Agregar assets temporales (SVGs de troquel, foto placeholder de caja de madera y set inicial de íconos SVG monocromáticos).
- [x] Implementar componente selector de tamaño y orientación (horizontal/vertical) conectado al estado del editor.
- [x] Verificar build de Fase 1 (`npm run build`).

---

## Fase 2: Editor de imagen y gestos móviles
- [x] Instalar e integrar la librería/motor de recorte y transformación de imagen en un componente cliente con carga diferida (`next/dynamic`, `ssr: false`).
- [x] Implementar carga de imagen desde dispositivo con validación de tipo/tamaño, manejo correcto de orientación EXIF y limpieza de `ObjectURL`.
- [x] Implementar controles táctiles (`touch-action: none`, `select-none`) y botones accesibles (`>= 44x44px`) para arrastre, zoom y rotación.
- [x] Superponer la guía visual del troquel (SVG) y la leyenda discreta de "Vista previa ilustrativa".
- [x] Implementar cálculo reactivo de DPI efectivo sobre el área recortada real y mostrar alerta visual de baja resolución cuando esté por debajo de `minDpi`.
- [x] Verificar build de Fase 2 (`npm run build`).

---

## Fase 3: Personalización de caja y vistas previas
- [x] Crear componente de vista previa de la tapa de la caja de madera con imagen frontal de fondo y efecto de texto integrado (`mix-blend-mode: multiply`).
- [x] Implementar input de frase/nombre/fecha con `font-size >= 16px`, contador de caracteres en vivo y filtro/bloqueo de emojis nativos del teclado.
- [x] Implementar selector de tipografías permitidas y galería cerrada de íconos SVG monocromáticos (`allowedIcons`) con posición fija (arriba/abajo del texto).
- [x] Implementar generación de vista previa descargable con marca de agua de Tu Puzzle ("Descargar vista previa" sin enviar mail).
- [x] Verificar build de Fase 3 (`npm run build`).

---

## Fase 4: Exportación lista para impresión y envío de pedidos
- [x] Implementar motor de exportación en Canvas que procese la imagen original sin comprimir aplicando encuadre, zoom, rotación y sangrado (`bleedMm`), sin quemar el troquel SVG.
- [x] Exportar en JPEG de alta calidad (`0.92`–`0.95`) con validación cliente de peso máximo (< 4 MB) y captura ligera de la tapa de la caja.
- [x] Crear utilidad generadora del código de referencia `TP-DDMM-XXXX` (alfabeto seguro sin `O, 0, I, 1, L`).
- [x] Crear formulario de datos del cliente (Nombre, Email, WhatsApp, `@usuario` IG opcional) con validaciones claras en español y prevención de envíos duplicados.
- [x] Implementar Route Handler `src/app/api/orders/route.ts` con validación estricta de payload/tamaño (códigos `400`, `413`, `500`), generación del código `TP-DDMM-XXXX` e integración con Resend hacia `tupuzzlefoto@gmail.com`.
- [x] Conectar el flujo final: envío de mail → confirmación con código `TP-DDMM-XXXX` + redirección automática vía `window.location.href` al `tiendanubeCartUrl` del producto, dejando visible la opción secundaria discreta de WhatsApp (con el código prearmado) para quienes prefieran transferir.
- [x] Verificar build de Fase 4 (`npm run build`).

---

## Fase 5: Pulido, QA móvil y deploy
- [x] Revisar checklist completo de `mobile-qa`: viewport `dvh`, zonas táctiles `44x44px`, inputs `>= 16px`, estados de carga/error y `window.location.href` para navegadores internos de Instagram/WhatsApp.
- [ ] Probar flujo end-to-end en entorno local con imágenes pesadas, fotos verticales de celular y simulación de errores de red.
- [ ] Configurar variables de entorno (`RESEND_API_KEY`, `ORDER_DESTINATION_EMAIL`, etc.) y crear `.env.example`.
- [ ] Ejecutar verificación final de terminal (`npx tsc --noEmit`, `npm run lint`, `npm run build`) y desplegar en Vercel.