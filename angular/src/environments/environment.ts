// Desarrollo (ng serve). Aquí solo van datos PÚBLICOS: la dirección de la
// API no es un secreto. Ninguna clave secreta va en Angular.
//
// Por ahora apunta a la API desplegada (Edge Function), como el sitio React
// en desarrollo. Para probar /auth/* contra Supabase local (Fase 3):
//   ng serve --configuration local (environment.local.ts)
export const environment = {
  production: false,
  apiUrl: 'https://ugscqizansixnsuzljtu.supabase.co/functions/v1/api',
  // Firestore, para los avisos del local (core/avisos-local.ts). Público por
  // diseño, como en frontend/vite.config.js: lo protegen las reglas de Firestore.
  firebase: { proyecto: 'el-tradicional-panaderia', clave: 'AIzaSyBS5cgMObB_2wA1J4ImnV2TZJPTYWzJuDQ' },
};
