import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

// ---- El interceptor del JWT -------------------------------------------------------
// - Pone "Authorization: Bearer <token>" SOLO en las peticiones a nuestra API
//   (environment.apiUrl). A cualquier otro sitio (EmailJS, Firestore) el
//   token no sale.
// - Si la API responde 401, la sesión ya no vale (venció, la cuenta se
//   desactivó o se cambió la clave): se cierra aquí. En /auth/* el 401 es
//   "correo o contraseña no son correctos", y eso no cierra nada.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const deLaApi = req.url.startsWith(`${environment.apiUrl}/`);
  if (!deLaApi) return next(req);

  const auth = inject(AuthService);
  const token = auth.tokenActual();
  const conToken = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  const esAuth = req.url.startsWith(`${environment.apiUrl}/auth/`);

  return next(conToken).pipe(
    catchError((e: unknown) => {
      if (e instanceof HttpErrorResponse && e.status === 401 && token && !esAuth) void auth.salir();
      return throwError(() => e);
    }),
  );
};
