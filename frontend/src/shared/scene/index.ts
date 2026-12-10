/**
 * Общее для three.js-сцен: слиток из «стеклянного» золота и точки рельефа.
 * Импортировать только из самих сцен (их грузит next/dynamic), иначе three.js попадёт в первый бандл.
 */
export { BAR, createBarGeometry } from './bar';
export { BAR_FRAGMENT, BAR_VERTEX, POINT_FRAGMENT } from './bar-shaders';
