---
name: nextjs-react-practices
description: Usar esta skill al crear componentes, hooks, rutas de API o configurar estilos en Next.js App Router y Tailwind CSS.
---

# Skill: Buenas Prácticas Next.js + React + Tailwind

## Arquitectura de Componentes
1. **Server vs. Client Components:** Mantener las páginas y layouts como Server Components por defecto. Usar `"use client"` únicamente en los componentes hoja que necesiten interactividad (editor de Canvas, formularios, estado local).
2. **Evitar `useEffect` innecesarios:** Derivar valores calculados (como DPI efectivo, relación de aspecto o validación de caracteres) directamente durante el render o con `useMemo` si el cálculo es pesado, en lugar de sincronizar estados con `useEffect`.
3. **Rutas de API (`src/app/api/`):** Validar siempre el body y el tamaño de los archivos recibidos en el servidor (respetando el límite de 4.5 MB de Vercel) antes de procesarlos o enviar emails. Devolver códigos HTTP claros (`400`, `413`, `500`) con mensajes estructurados en JSON.

## Rendimiento y Tailwind
1. **Carga diferida:** Si el editor de imágenes o las vistas previas usan librerías pesadas, importarlas con `next/dynamic` (`ssr: false`) para no bloquear la carga inicial en móviles.
2. **Estilos consistentes:** Usar exclusivamente clases utilitarias de Tailwind CSS. Evitar CSS inline salvo para transformaciones dinámicas del editor (coordenadas `x/y`, `scale`, `rotate`).
3. **Tipado estricto:** Prohibido usar `any`. Usar `unknown` con validación o tipos explícitos definidos en `src/types/`.