import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { App } from '../../app';
import { routes } from '../../app.routes';
import { environment } from '../../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { tokenDePrueba } from './jwt.spec';

const API = environment.apiUrl;
const CUENTA = { nombre: 'Ana Pérez', correo: 'ana@correo.com', telefono: '991234567', direccion: 'Calle 1', metodo: 'efectivo' };
const token = (roles = ['Cliente']) => tokenDePrueba({ sub: 'u-1', usu: 'USU0000006', roles, exp: Math.floor(Date.now() / 1000) + 3600 });

describe('La sesión (AuthService, interceptor y guards)', () => {
  let fixture: ComponentFixture<App>;
  let pagina: HTMLElement;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    fixture = TestBed.createComponent(App);
    pagina = fixture.nativeElement as HTMLElement;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(async () => {
    await TestBed.inject(AuthService).salir();
    sessionStorage.clear();
    localStorage.clear();
  });

  const ir = async (url: string) => { await router.navigateByUrl(url); await fixture.whenStable(); };
  const escribir = (sel: string, valor: string) => {
    const el = pagina.querySelector<HTMLInputElement>(sel)!;
    el.value = valor;
    el.dispatchEvent(new Event('input'));
  };
  const titulo = () => pagina.querySelector('h1')?.textContent?.trim();
  // Lo que pidan Mis pedidos y la ficha mientras tanto no importa aquí.
  const soltarPedidos = () => http.match(`${API}/pedidos`).forEach((p) => p.flush({ pedidos: [] }));

  it('sin sesión, Mis datos lleva a Iniciar sesión', async () => {
    await ir('/cuenta');
    expect(router.url).toBe('/cuenta/entrar');
    expect(titulo()).toBe('Iniciar sesión');
  });

  it('entra con /auth/login, guarda el token cifrado y lo manda como Bearer', async () => {
    await ir('/cuenta/entrar');
    escribir('#cuenta-entrar-correo', 'ana@correo.com');
    escribir('#cuenta-entrar-clave', 'Clave123');
    pagina.querySelector<HTMLButtonElement>('.cuenta-entrar')!.click();

    const login = await vi.waitFor(() => http.expectOne(`${API}/auth/login`));
    expect(login.request.body).toEqual({ correo: 'ana@correo.com', clave: 'Clave123' });
    expect(login.request.headers.has('Authorization')).toBe(false);
    const t = token();
    login.flush({ token: t, expira: 3600, roles: ['Cliente'] });

    const cuenta = await vi.waitFor(() => http.expectOne(`${API}/cuenta`));
    expect(cuenta.request.headers.get('Authorization')).toBe(`Bearer ${t}`);
    cuenta.flush(CUENTA);
    await vi.waitFor(() => expect(router.url).toBe('/cuenta'));
    soltarPedidos();
    await fixture.whenStable();
    expect(titulo()).toBe('Mis datos');
    // En sessionStorage solo va cifrado: el token no se ve tal cual.
    const guardado = Object.values({ ...sessionStorage }).join(' ');
    expect(guardado).not.toContain(t);
    expect(guardado.length).toBeGreaterThan(0);
  });

  it('el 401 del login es "no entra" y no cierra nada', async () => {
    await ir('/cuenta/entrar');
    escribir('#cuenta-entrar-correo', 'ana@correo.com');
    escribir('#cuenta-entrar-clave', 'mala');
    pagina.querySelector<HTMLButtonElement>('.cuenta-entrar')!.click();
    const login = await vi.waitFor(() => http.expectOne(`${API}/auth/login`));
    login.flush({ error: 'El correo o la contraseña no son correctos.' }, { status: 401, statusText: 'No' });
    await vi.waitFor(() => expect(pagina.querySelector('#cuenta-entrar-clave-error')?.textContent).toContain('no son correctos'));
    expect(router.url).toBe('/cuenta/entrar');
  });

  it('un 401 fuera de /auth cierra la sesión', async () => {
    const auth = TestBed.inject(AuthService);
    const entrada = auth.entrar('ana@correo.com', 'Clave123');
    (await vi.waitFor(() => http.expectOne(`${API}/auth/login`))).flush({ token: token(), expira: 3600, roles: ['Cliente'] });
    (await vi.waitFor(() => http.expectOne(`${API}/cuenta`))).flush(CUENTA);
    await entrada;
    expect(auth.dentro()).toBe(true);
    const editar = auth.editar({ nombre: 'Ana Pérez', telefono: '991234567', direccion: '', metodo: 'efectivo' });
    (await vi.waitFor(() => http.expectOne(`${API}/cuenta`))).flush({ error: 'Sesión vencida' }, { status: 401, statusText: 'No' });
    expect(await editar).toBe('Tu sesión caducó. Vuelve a iniciar sesión para guardar.');
    await vi.waitFor(() => expect(auth.dentro()).toBe(false));
  });

  it('con sesión, Iniciar sesión lleva a la página de antes (no a Mis datos); y /confirmar sin canasta, a la portada', async () => {
    const auth = TestBed.inject(AuthService);
    const entrada = auth.entrar('ana@correo.com', 'Clave123');
    (await vi.waitFor(() => http.expectOne(`${API}/auth/login`))).flush({ token: token(), expira: 3600, roles: ['Cliente'] });
    (await vi.waitFor(() => http.expectOne(`${API}/cuenta`))).flush(CUENTA);
    await entrada;
    await ir('/cuenta/entrar');
    soltarPedidos();
    expect(router.url).toBe('/');
    await ir('/confirmar');
    expect(router.url).toBe('/');
  });
});
