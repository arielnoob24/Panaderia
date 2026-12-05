// Desarrollo (ng serve). Aquí solo van datos PÚBLICOS: la dirección de la
// API no es un secreto. Ninguna clave secreta va en Angular.
//
// Por ahora apunta a la API desplegada (Edge Function), como el sitio React
// en desarrollo. Para probar /auth/* contra Supabase local (Fase 3):
//   ng serve --configuration local (environment.local.ts)
export const environment = {
  production: false,
  apiUrl: 'https://ugscqizansixnsuzljtu.supabase.co/functions/v1/api',
};
