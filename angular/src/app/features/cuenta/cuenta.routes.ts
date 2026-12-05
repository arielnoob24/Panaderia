import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { pendienteGuard, sesionGuard, sinSesionGuard } from '../../core/auth/auth.guards';
import { CatalogoService } from '../../core/catalogo/catalogo.service';

// ---- Las páginas de la cuenta (/cuenta/...) -------------------------------------
// Todas dentro del marco de la tienda, en su propio paquete. Los guards hacen
// lo de Desvio.jsx de React: una página que no corresponde lleva a la que sí.
//   - entrar, crear y recuperar: sin sesión (con ella, a Mis datos);
//   - verificar: con una cuenta esperando su código;
//   - Mis datos, pedidos, favoritos, canasta y pago: con sesión (sin ella, a entrar).
// Favoritos y canasta necesitan el catálogo: se pide antes de enseñarlas.
const catalogo = { cargado: () => inject(CatalogoService).cargar().then(() => true) };

export const CUENTA_ROUTES: Routes = [
  { path: '', canActivate: [sesionGuard], loadComponent: () => import('./datos/mis-datos').then((m) => m.MisDatos) },
  { path: 'entrar', canActivate: [sinSesionGuard], loadComponent: () => import('./entrar/entrar').then((m) => m.Entrar) },
  { path: 'crear', canActivate: [sinSesionGuard], loadComponent: () => import('./crear/crear').then((m) => m.Crear) },
  { path: 'verificar', canActivate: [pendienteGuard], loadComponent: () => import('./verificar/verificar').then((m) => m.Verificar) },
  { path: 'recuperar', canActivate: [sinSesionGuard], loadComponent: () => import('./recuperar/recuperar').then((m) => m.Recuperar) },
  { path: 'pedidos', canActivate: [sesionGuard], loadComponent: () => import('./pedidos/mis-pedidos').then((m) => m.MisPedidos) },
  {
    path: 'favoritos', canActivate: [sesionGuard], resolve: catalogo,
    loadComponent: () => import('./favoritos/mis-favoritos').then((m) => m.MisFavoritos),
  },
  {
    path: 'canasta', canActivate: [sesionGuard], resolve: catalogo,
    loadComponent: () => import('./canasta-fija/mi-canasta-fija').then((m) => m.MiCanastaFija),
  },
  { path: 'pago', canActivate: [sesionGuard], loadComponent: () => import('./pago/forma-de-pago').then((m) => m.FormaDePago) },
];
