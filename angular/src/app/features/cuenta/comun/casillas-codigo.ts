import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChildren } from '@angular/core';

// ---- El código en 6 casillas --------------------------------------------------------
// Como frontend/src/cuenta/CasillasCodigo.jsx. Una cifra por casilla:
//   - al escribir una cifra el foco salta solo a la siguiente;
//   - Retroceso en una casilla vacía vuelve a la anterior y la borra;
//   - las flechas (e Inicio y Fin) se mueven entre ellas;
//   - pegar el código, en cualquier casilla, lo reparte entero (también lo
//     que el teléfono rellena solo en la primera, one-time-code);
//   - Enter comprueba.
// Lo que no es cifra no entra. Al enfocar una casilla se selecciona lo que
// tiene, para escribir encima sin borrar antes.
//
// Emite (cambio) con "comprobar" en true al llenar la sexta, o al quedar
// todas llenas de golpe (pegando). Corregir una del medio con todas llenas
// no comprueba: para eso está Enter.
const N = 6;
const VACIAS = (): string[] => Array<string>(N).fill('');
const llenas = (c: string[]) => c.every(Boolean);

@Component({
  selector: 'app-casillas-codigo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `
    <fieldset class="codigo-casillas">
      <legend class="codigo-leyenda">Código de 6 cifras</legend>
      <div class="codigo-fila">
        @for (cifra of cifras(); track $index; let i = $index) {
          <input #casilla class="codigo-casilla" [class.is-llena]="!!cifra" [class.is-mal]="mal()" type="text"
                 inputmode="numeric" pattern="[0-9]*" [attr.autocomplete]="i === 0 ? 'one-time-code' : 'off'"
                 [attr.aria-label]="'Cifra ' + (i + 1) + ' de 6'" [attr.aria-describedby]="idError()" [attr.aria-invalid]="mal()"
                 [value]="cifra" (input)="alEscribir(i, $event)" (paste)="alPegar(i, $event)"
                 (keydown)="alTeclear(i, $event)" (focus)="seleccionar($event)" />
        }
      </div>
    </fieldset>
  `,
})
export class CasillasCodigo {
  readonly idError = input.required<string>();
  readonly mal = input(false);
  readonly cambio = output<{ codigo: string; comprobar: boolean }>();
  readonly enter = output<string>();

  protected readonly cifras = signal<string[]>(VACIAS());
  private readonly casillas = viewChildren<ElementRef<HTMLInputElement>>('casilla');

  get codigo(): string { return this.cifras().join(''); }

  enfocar(i = 0): void {
    this.casillas()[Math.max(0, Math.min(N - 1, i))]?.nativeElement.focus();
  }

  vaciar(): void { this.poner(VACIAS(), false); }

  // Lo que se ve en cada casilla tiene que ser lo guardado: si se tecleó
  // encima la misma cifra, Angular no repinta y quedarían dos.
  private poner(nuevo: string[], comprobar: boolean): void {
    this.cifras.set(nuevo);
    this.casillas().forEach((c, i) => { if (c.nativeElement.value !== nuevo[i]) c.nativeElement.value = nuevo[i]; });
    this.cambio.emit({ codigo: nuevo.join(''), comprobar });
  }

  // Reparte desde la casilla 'desde' (o desde la primera si viene el código
  // entero) y deja el foco después de la última cifra puesta.
  private repartir(desde: number, digitos: string): void {
    const inicio = digitos.length >= N ? 0 : desde;
    const nuevo = [...this.cifras()];
    const trozo = digitos.slice(0, N - inicio);
    [...trozo].forEach((d, k) => { nuevo[inicio + k] = d; });
    this.enfocar(inicio + trozo.length);
    this.poner(nuevo, llenas(nuevo));
  }

  protected alEscribir(i: number, e: Event): void {
    const digitos = (e.target as HTMLInputElement).value.replace(/\D/g, '');
    const antes = this.cifras();
    if (!digitos) {
      const nuevo = [...antes];
      nuevo[i] = '';
      this.poner(nuevo, false);
      return;
    }
    let cifra: string | null = null;
    if (digitos.length === 1) cifra = digitos;
    // Se escribió al lado de la que ya había (sin seleccionarla): vale la nueva.
    else if (digitos.length === 2 && antes[i] && digitos.includes(antes[i])) cifra = digitos.replace(antes[i], '');
    if (cifra === null) { this.repartir(i, digitos); return; }
    const nuevo = [...antes];
    nuevo[i] = cifra;
    if (i < N - 1) this.enfocar(i + 1);
    this.poner(nuevo, llenas(nuevo) && (i === N - 1 || !llenas(antes)));
  }

  protected alPegar(i: number, e: ClipboardEvent): void {
    const digitos = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
    e.preventDefault();
    if (digitos) this.repartir(i, digitos);
  }

  protected alTeclear(i: number, e: KeyboardEvent): void {
    const teclas: Record<string, () => void> = {
      ArrowLeft: () => this.enfocar(i - 1),
      ArrowRight: () => this.enfocar(i + 1),
      Home: () => this.enfocar(0),
      End: () => this.enfocar(N - 1),
      Enter: () => this.enter.emit(this.codigo),
    };
    if (e.key === 'Backspace' && !this.cifras()[i] && i > 0) {
      e.preventDefault();
      const nuevo = [...this.cifras()];
      nuevo[i - 1] = '';
      this.poner(nuevo, false);
      this.enfocar(i - 1);
    } else if (teclas[e.key]) {
      e.preventDefault();
      teclas[e.key]();
    }
  }

  protected seleccionar(e: FocusEvent): void {
    (e.target as HTMLInputElement).select();
  }
}
