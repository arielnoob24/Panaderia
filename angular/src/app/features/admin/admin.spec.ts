import { UrlSegment } from '@angular/router';
import { FalloApi } from '../../core/api';
import { rutaAdmin } from './ruta-admin';
import { textoDeFallo } from './comun/admin';

// La ruta del panel y los textos de sus fallos.
const segmentos = (url: string) => url.split('/').filter(Boolean).map((p) => new UrlSegment(p, {}));
const coincide = (url: string) => rutaAdmin(segmentos(url), null as never, null as never);

describe('rutaAdmin', () => {
  it('coincide con /admin y con cada sección que existe', () => {
    expect(coincide('/admin')?.posParams).toBeUndefined();
    expect(coincide('/admin/pedidos')?.posParams?.['seccion'].path).toBe('pedidos');
    expect(coincide('/admin/contabilidad')).not.toBeNull();
  });

  it('una sección que no existe coincide: el panel dice que no existe', () => {
    expect(coincide('/admin/otra')?.posParams?.['seccion'].path).toBe('otra');
  });

  it('no coincide con más partes ni fuera del panel (va a la 404)', () => {
    expect(coincide('/admin/pedidos/1')).toBeNull();
    expect(coincide('/tienda')).toBeNull();
  });
});

describe('textoDeFallo', () => {
  it('dice cada fallo como en React', () => {
    expect(textoDeFallo(new FalloApi('x', 0))).toContain('No pudimos conectar');
    expect(textoDeFallo(new FalloApi('x', 401))).toBe('Tu sesión caducó. Vuelve a iniciar sesión.');
    expect(textoDeFallo(new FalloApi('x', 403))).toBe('Tu rol no tiene permiso para esto.');
    expect(textoDeFallo(new FalloApi('x', 503))).toContain('El servidor tuvo un problema');
    // Un 400 trae el texto de la base, tal cual.
    expect(textoDeFallo(new FalloApi('La cédula no es válida.', 400))).toBe('La cédula no es válida.');
  });
});
