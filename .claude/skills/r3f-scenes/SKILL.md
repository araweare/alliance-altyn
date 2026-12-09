---
name: r3f-scenes
description: Как писать three.js-сцены на React Three Fiber и drei в этом проекте (Next.js 16, FSD, фирменный стиль). Использовать перед созданием или правкой любой 3D-сцены: слиток индекса, рельеф Таласа, частицы событий, постобработка.
---

# 3D-сцены: React Three Fiber + drei

Стек: `three`, `@react-three/fiber` 9, `@react-three/drei` 10, `@react-three/postprocessing` 3. Пример: `frontend/src/widgets/gold-ingot/`.

## Подключение в Next.js

- Сцена — клиентский компонент (`'use client'`) в `ui/<Name>Scene.tsx` виджета.
- Наружу отдаём ленивую обёртку через `next/dynamic(..., { ssr: false, loading })`: three.js не попадает в серверный рендер и первый бандл.
- Размер задаёт родитель (`h-[420px]`, `size-full`); `<Canvas>` растягивается на него.

## Стиль (см. скил alliance-altyn-brand)

- Цвета только из `BRAND_COLORS` (`@/shared/config`).
- Золото по брендбуку: полупрозрачное, тёплое, со свечением. `MeshTransmissionMaterial` (drei) с `color=yellow`, `attenuationColor=orange`, `background=orange`; или `MeshPhysicalMaterial` с `transmission`, `thickness`, `roughness≈0.15–0.3`.
- Рельеф: облако точек (`<points>` + `BufferGeometry`, один draw call), цвет `yellow`/`orange` на `ink`. Дизеринг имитировать плотностью и размером точек.
- Знак влияния события: `norma` (+) / `avariya` (−), сила — размер или яркость.
- Движение медленное и плавное: вращение до ~0.2 рад/с, без пружин и отскоков. При `prefers-reduced-motion` анимацию остановить (`frameloop="demand"`).

## Работает офлайн и у жюри

- Не использовать `<Environment preset=...>` и любые HDR, шрифты и модели с CDN: drei тянет их из сети. Свет собирать из `<Lightformer>` внутри `<Environment>` или из обычных источников.
- Модели и текстуры, если понадобятся, класть в `frontend/public/` и грузить локально (`useGLTF('/models/...')`, `useTexture`).
- Нужен запасной вид без WebGL: проверить `WebGL2RenderingContext` или ловить ошибку `Canvas` и показывать 2D-версию (картинку или SVG) в том же месте.

## Производительность

- `dpr={[1, 2]}`, не больше.
- Много одинаковых объектов — `<Instances>` / `InstancedMesh` или `<points>`, не сотни `<mesh>`.
- В `useFrame` не создавать объекты (`new Vector3()` и т. п.); заводить их один раз через `useMemo`/`useRef`.
- Анимацию вести через ref и `useFrame`, а не через React-состояние каждый кадр.
- Если сцена статична между событиями — `frameloop="demand"` и `invalidate()` при изменениях.
- `samples` и `resolution` у `MeshTransmissionMaterial` держать низкими (≤ 6 и ≤ 512) — это дорогой материал.
- Постобработку (`EffectComposer`, `Bloom`) добавлять только если без неё не получается свечение; `Bloom` с `mipmapBlur` и низким `intensity`.

## Связь с данными

- Сцена получает готовые данные пропсами (значение индекса, список событий); запросы и сторы живут в фиче или сущности, не в сцене.
- Клик или наведение на объект в 3D: `onClick` / `onPointerOver` на mesh вызывает колбэк из пропсов, а выбранное событие хранится в zustand-сторе фичи.
