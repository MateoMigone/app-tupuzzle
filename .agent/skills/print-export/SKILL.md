---
name: print-export
description: Usar esta skill al implementar o modificar el editor de Canvas, el cálculo de resolución (DPI), el sangrado (bleed) o la exportación de archivos listos para impresión.
---

# Skill: Editor de Imagen y Exportación para Impresión

## Objetivo
Asegurar que la imagen exportada coincida exactamente con lo que el cliente vio en pantalla, respete las medidas físicas de impresión y no degrade la calidad al recortar.

## Reglas técnicas
1. **Separación Preview vs. Exportación:**
   - La vista previa en pantalla puede renderizarse a resolución de pantalla para mantener fluidez en celulares.
   - Al exportar, procesar siempre desde la **imagen original sin comprimir** aplicando las mismas coordenadas de encuadre, zoom y rotación.
2. **Formato, peso y límite de Vercel:**
   - Exportar el archivo final en **JPEG de alta calidad (`0.92` a `0.95`)** en lugar de PNG para mantener fidelidad de impresión sin disparar el peso.
   - Validar que el peso total del payload quede **por debajo de 4 MB** antes de enviarlo a `/api/` para evitar errores `413 Payload Too Large` en Vercel (límite de 4.5 MB).
3. **Orientación EXIF:**
   - Asegurar que las fotos verticales sacadas con celular respeten su orientación EXIF real al cargarse en el Canvas y al exportarse, evitando rotaciones inesperadas.
4. **Cálculo de resolución (DPI):**
   - Calcular los DPI efectivos en base al área recortada real (no al tamaño total de la foto original) dividida por las dimensiones físicas en pulgadas del producto elegido.
   - Disparar la alerta de baja resolución de forma reactiva si el usuario hace demasiado zoom.
5. **Sangrado (Bleed) y guías:**
   - Incluir el margen de sangrado definido en la configuración del producto al generar el archivo final.
   - Nunca "quemar" las líneas guía o el troquel visual dentro del archivo final que se envía a imprimir (solo van en la vista previa).
6. **Limpieza de memoria:**
   - Liberar siempre los `ObjectURL` (`URL.revokeObjectURL`) y referencias pesadas de Canvas cuando el usuario cambia de foto o desmonta el componente, para evitar que el navegador móvil se cierre por falta de RAM.