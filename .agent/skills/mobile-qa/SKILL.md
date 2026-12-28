---
name: mobile-qa
description: Usar esta skill antes de dar por terminada una feature de UI, al implementar gestos táctiles o antes de hacer commit y deploy.
---

# Skill: QA Móvil y Revisión Pre-Commit

## Objetivo
Asegurar que la aplicación funcione sin trabas en celulares (especialmente navegadores integrados de Instagram y WhatsApp) y que el código pase todas las verificaciones antes de commitear.

## Checklist de UX Móvil
1. **Viewport seguro:** Usar `dvh` (`min-h-dvh`) en lugar de `vh` para evitar que las barras de navegación móviles tapen botones inferiores.
2. **Gestos del editor:** Confirmar que el contenedor del editor de fotos tenga `touch-action: none` y `select-none` para que arrastrar o hacer pinch-to-zoom no mueva toda la página ni seleccione texto.
3. **Zonas táctiles:** Todos los botones interactivos (rotar, zoom, subir foto, enviar) deben tener un área táctil mínima de `44x44px`.
4. **Inputs en iOS/Android:** Los inputs de texto (ej. dedicatoria de caja, email, WhatsApp) deben tener `font-size` de al menos `16px` para evitar el zoom automático molesto en Safari iOS.
5. **Redirección a Tiendanube:** Verificar que, tras enviar el mail, la redirección al carrito de Tiendanube use `window.location.href` (y nunca `window.open`), ya que los navegadores internos de Instagram y WhatsApp suelen bloquear pop-ups o pestañas nuevas.
6. **Estados de carga y error:** Toda subida de imagen o envío de pedido debe mostrar estado de carga (`loading`), deshabilitar el botón para evitar envíos duplicados y mostrar mensajes de error claros en español.

## Checklist de Terminal (Obligatorio)
Ejecutar en orden y corregir cualquier error antes de cerrar la tarea:
1. `npx tsc --noEmit`
2. `npm run lint`
3. `npm run build` (al cerrar cada fase de `docs/TASKS.md`)