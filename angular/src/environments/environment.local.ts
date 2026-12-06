// Para probar contra Supabase LOCAL (Docker), con "ng serve --configuration local"
// (angular.json). Solo datos públicos: la dirección de la API local.
export const environment = {
  production: false,
  apiUrl: 'http://127.0.0.1:54321/functions/v1/api',
  // Firestore, para los avisos del local (core/avisos-local.ts). Público por
  // diseño, como en frontend/vite.config.js: lo protegen las reglas de Firestore.
  firebase: { proyecto: 'el-tradicional-panaderia', clave: 'AIzaSyBS5cgMObB_2wA1J4ImnV2TZJPTYWzJuDQ' },
};
