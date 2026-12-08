import { textoDe } from './validadores';
import { grupoTarjeta } from './tarjeta';

// El validador del formulario reactivo: el mismo grupo que usa /confirmar.
describe('El formulario de la tarjeta', () => {
  const llenar = (numero: string, cvv: string, vence = '12/30', titular = 'Ana Pérez') => {
    const g = grupoTarjeta();
    g.setValue({ numero, vence, cvv, titular });
    return g;
  };

  it('es válido con la tarjeta de prueba de cada marca', () => {
    expect(llenar('4242 4242 4242 4242', '123').valid).toBe(true);
    expect(llenar('5555 5555 5555 4444', '123').valid).toBe(true);
    expect(llenar('3782 8224 6310 005', '1234').valid).toBe(true);
  });

  it('un dígito cambiado deja el número inválido con su mensaje', () => {
    const g = llenar('4242 4242 4242 4241', '123');
    expect(g.valid).toBe(false);
    expect(textoDe(g.controls.numero)).toBe('El número de la tarjeta no es válido: revisa los dígitos.');
  });

  it('largo incorrecto, fecha vencida y CVV incorrecto', () => {
    const g = llenar('5555 5555 5555 444', '12', '01/20', ' ');
    expect(textoDe(g.controls.numero)).toContain('una Mastercard tiene 16 dígitos');
    expect(textoDe(g.controls.vence)).toBe('Esa tarjeta ya venció.');
    expect(textoDe(g.controls.cvv)).toBe('Son los 3 dígitos del reverso.');
    expect(textoDe(g.controls.titular)).toBe('Escribe el nombre del titular.');
  });

  it('al cambiar a American Express, el CVV de 3 cifras pasa a fallar', () => {
    const g = llenar('4242 4242 4242 4242', '123');
    expect(g.controls.cvv.valid).toBe(true);
    g.controls.numero.setValue('3782 8224 6310 005');
    expect(textoDe(g.controls.cvv)).toBe('Son los 4 dígitos del frente de la tarjeta.');
    expect(g.valid).toBe(false);
  });
});
