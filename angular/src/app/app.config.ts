import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // HttpClient con fetch. El interceptor del JWT (paso 6) entra en la lista.
    provideHttpClient(withFetch(), withInterceptors([])),
    // Paso 6: provideAppInitializer(() => inject(AuthService).restaurar()),
    // para que la sesión cifrada esté cargada antes de la primera navegación.
  ],
};
