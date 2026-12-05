import { fallaClave, fallaCorreo, fallaNombre, fallaTelefono, iniciales, partirNombre, soloNueve } from './reglas-cuenta';

describe('Las reglas de la cuenta (las mismas de React)', () => {
  it('el teléfono se queda en los nueve dígitos, con o sin prefijo', () => {
    expect(soloNueve('0991234567')).toBe('991234567');
    expect(soloNueve('+593 99 123 4567')).toBe('991234567');
    expect(soloNueve('99a12')).toBe('9912');
    expect(fallaTelefono('991234567')).toBe('');
    expect(fallaTelefono('891234567')).toBe('Son 9 números después del +593, empezando por 9.');
    expect(fallaTelefono('')).toBe('Escribe tu número.');
  });

  it('al correo se le dice lo que le falta', () => {
    expect(fallaCorreo('')).toBe('Escribe tu correo.');
    expect(fallaCorreo('juan')).toBe('Le falta el @ y todo lo que sigue, por ejemplo @gmail.com.');
    expect(fallaCorreo('juan@gmail')).toBe('Le falta el final, por ejemplo .com, .ec o .es.');
    expect(fallaCorreo('juan@gmail.com')).toBe('');
  });

  it('el nombre pide apellido y la contraseña sus cuatro requisitos', () => {
    expect(fallaNombre('Ana')).toBe('Falta el apellido.');
    expect(fallaNombre('Ana Pérez')).toBe('');
    expect(fallaClave('abcdefgh')).toBe('A la contraseña le falta algo de la lista.');
    expect(fallaClave('Abcdefg1')).toBe('');
  });

  it('parte el nombre como la API (la mitad de arriba son nombres)', () => {
    expect(partirNombre('María Pérez')).toEqual({ nombres: 'María', apellidos: 'Pérez' });
    expect(partirNombre('Juan Carlos Pérez')).toEqual({ nombres: 'Juan Carlos', apellidos: 'Pérez' });
    expect(iniciales('María Pérez')).toBe('MP');
  });
});
