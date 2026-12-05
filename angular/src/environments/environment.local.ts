// Para probar contra Supabase LOCAL (Docker), con "ng serve --configuration local"
// (angular.json). Solo datos públicos: la dirección de la API local.
export const environment = {
  production: false,
  apiUrl: 'http://127.0.0.1:54321/functions/v1/api',
};
