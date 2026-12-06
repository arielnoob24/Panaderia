// Producción (ng build). Reemplaza a environment.ts (angular.json,
// fileReplacements). Solo datos públicos.
export const environment = {
  production: true,
  apiUrl: 'https://ugscqizansixnsuzljtu.supabase.co/functions/v1/api',
  // Firestore, para los avisos del local (core/avisos-local.ts). Público por
  // diseño, como en frontend/vite.config.js: lo protegen las reglas de Firestore.
  firebase: { proyecto: 'el-tradicional-panaderia', clave: 'AIzaSyBS5cgMObB_2wA1J4ImnV2TZJPTYWzJuDQ' },
};
