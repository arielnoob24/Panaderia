import { UrlMatcher, UrlSegment } from '@angular/router';

/**
 * "/admin" y "/admin/<sección>" son UNA ruta (como la tienda): así el panel
 * no se vuelve a crear al cambiar de pestaña. Una sección que no existe
 * también coincide: el panel dice "esa sección no existe" con el menú a la
 * vista. Va en su propio archivo para que store.routes.ts no arrastre el
 * código del panel.
 */
export const rutaAdmin: UrlMatcher = (s: UrlSegment[]) => {
  if (s[0]?.path !== 'admin') return null;
  if (s.length === 1) return { consumed: s };
  if (s.length === 2) return { consumed: s, posParams: { seccion: s[1] } };
  return null;
};
