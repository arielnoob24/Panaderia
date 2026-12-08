import { AbstractControl, FormControl, FormGroup, ValidationErrors } from '@angular/forms';
import { falloCvv, falloNumero, falloTitular, falloVence } from '../../core/pedido/tarjeta';
import { regla } from './validadores';

// ---- La tarjeta como formulario reactivo ---------------------------------------
// Las reglas de core/pedido/tarjeta.ts puestas como validadores. El error va
// en { regla: texto } (lo lee textoDe). El CVV mira además el número de su
// mismo grupo, porque su largo depende de la marca.
export const validaNumero = regla(falloNumero, false);
export const validaVence = regla((v) => falloVence(v), false);
export const validaTitular = regla(falloTitular, false);
export function validaCvv(c: AbstractControl): ValidationErrors | null {
  const texto = falloCvv(String(c.value ?? ''), String(c.parent?.get('numero')?.value ?? ''));
  return texto ? { regla: texto } : null;
}

const campo = (validador: (c: AbstractControl) => ValidationErrors | null) =>
  new FormControl('', { nonNullable: true, validators: validador });

// El grupo de la tarjeta. Si cambia el número (y con él la marca), el CVV ya
// escrito se vuelve a revisar.
export function grupoTarjeta() {
  const g = new FormGroup({
    numero: campo(validaNumero),
    vence: campo(validaVence),
    cvv: campo(validaCvv),
    titular: campo(validaTitular),
  });
  g.controls.numero.valueChanges.subscribe(() => g.controls.cvv.updateValueAndValidity({ emitEvent: false }));
  return g;
}
