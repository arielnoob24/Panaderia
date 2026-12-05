import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

// ---- Validadores de los formularios reactivos --------------------------------------
// Las reglas son funciones puras que devuelven '' si el valor vale, o el
// texto de lo que falta (core/cuenta/reglas-cuenta.ts, core/pedido/cobro.ts).
// Aquí se convierten en validadores de Angular: el error lleva su texto en
// { regla: '...' }, y la plantilla lo enseña con textoDe().

/** Un validador a partir de una regla. El valor se mira sin espacios a los lados. */
export function regla(falla: (valor: string) => string, recortar = true): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const valor = String(c.value ?? '');
    const texto = falla(recortar ? valor.trim() : valor);
    return texto ? { regla: texto } : null;
  };
}

/** El texto del primer error de un control ('' si no tiene). */
export const textoDe = (c: AbstractControl | null): string => (c?.errors?.['regla'] as string | undefined) ?? '';

// ---- Sanitización -----------------------------------------------------------------
// Lo que se escribe se manda limpio: sin espacios a los lados ni repetidos y
// sin caracteres de control (saltos de línea raros, el carácter nulo...). No
// hace falta escapar HTML: Angular nunca mete texto como HTML (interpola con
// textContent), y la API vuelve a validar todo.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export const limpiarLinea = (v: unknown, tope = 200): string =>
  String(v ?? '').replace(CONTROL, '').replace(/\s+/g, ' ').trim().slice(0, tope);

/** Como limpiarLinea, pero deja los saltos de línea (un textarea). */
export const limpiarTexto = (v: unknown, tope = 1000): string =>
  String(v ?? '').replace(CONTROL, '').replace(/[ \t]+/g, ' ').trim().slice(0, tope);
