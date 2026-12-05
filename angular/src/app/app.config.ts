import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // HttpClient con fetch, y el interceptor que pone el JWT en las
    // peticiones a nuestra API.
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    // La sesión cifrada se carga antes de la primera navegación, para que
    // los guards ya sepan si hay alguien dentro.
    provideAppInitializer(() => inject(AuthService).restaurar()),
  ],
};
