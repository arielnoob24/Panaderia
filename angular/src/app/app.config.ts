import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withPreloading } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { CatalogoService } from './core/catalogo/catalogo.service';
import { GuardadoCuentaService } from './core/cuenta/guardado-cuenta.service';
import { Precarga } from './core/precarga';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withPreloading(Precarga)),
    // HttpClient con fetch, y el interceptor que pone el JWT en las
    // peticiones a nuestra API.
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    // La sesión cifrada se carga antes de la primera navegación, para que
    // los guards ya sepan si hay alguien dentro.
    // El catálogo se pide ya, sin esperarlo: cuando se abre la tienda ya viene
    // en camino (o ya llegó), en vez de pedirse después de bajar su código.
    // La canasta y los favoritos se copian en la cuenta con la sesión abierta.
    provideAppInitializer(() => {
      void inject(CatalogoService).cargar();
      inject(GuardadoCuentaService);
      return inject(AuthService).restaurar();
    }),
  ],
};
