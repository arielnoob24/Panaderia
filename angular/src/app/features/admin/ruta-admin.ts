import { UrlMatcher, UrlSegment } from '@angular/router';
import { SECCIONES } from '../../core/admin/panel.service';

/**
 * "/admin" y "/admin/<sección>" son UNA ruta (como la tienda): así el panel
 * no se vuelve a crear al cambiar de pestaña. Una sección que no existe no
 * coincide y cae en la 404. Va en su propio archivo para que store.routes.ts
 * no arrastre el código del panel.
 */
export const rutaAdmin: UrlMatcher = (s: UrlSegment[]) => {
  if (s[0]?.path !== 'admin') return null;
  if (s.length === 1) return { consumed: s };
  if (s.length === 2 && SECCIONES.some((x) => x.id === s[1].path)) return { consumed: s, posParams: { seccion: s[1] } };
  return null;
};
