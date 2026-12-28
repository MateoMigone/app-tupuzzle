---
name: product-template
description: Usar esta skill cada vez que se agregue o modifique un tamaño de rompecabezas, orientación o nuevo producto personalizable.
---

# Skill: Gestión de Plantillas de Producto

## Objetivo
Garantizar que cada producto o variante se agregue únicamente mediante configuración tipada, sin duplicar componentes del editor.

## Checklist de implementación
1. **Definición de tipos:** Verificar que `src/types/product.ts` soporte las propiedades necesarias:
   - `id`, `name`, `category`
   - `dimensionsMm`: `{ width: number; height: number }`
   - `bleedMm`: margen de sangrado para corte/impresión
   - `minDpi`: resolución mínima recomendada (ej. 150 o 300)
   - `aspectRatio`: calculado o explícito
   - `overlaySvgPath`: ruta al troquel/guía visual (opcional)
   - `tiendanubeCartUrl`: link directo al carrito de Tiendanube para esa variante/tamaño
   - `customFields`: configuración de personalización adicional (ej. tapa de caja: máximo de caracteres, fuentes permitidas y `allowedIcons` con la lista de íconos SVG monocromáticos opcionales)
2. **Registro:** Agregar la nueva variante en `src/config/products.ts`.
3. **Validación:** Comprobar que el editor renderiza la nueva proporción, aplica el sangrado correcto al exportar, calcula bien la alerta de baja resolución y redirige al link de carrito correspondiente.
4. **Test rápido:** Ejecutar `npx tsc --noEmit` para confirmar que no hay errores de tipado.