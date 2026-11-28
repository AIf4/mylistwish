export const avatares = [
  { id: 'santa', nombre: 'Santa' },
  { id: 'nino-dios', nombre: 'Niño Dios' },
  { id: 'grinch', nombre: 'Grinch' },
  { id: 'mama-noel', nombre: 'Mamá Noel' },
  { id: 'reno', nombre: 'Reno' },
  { id: 'elfo', nombre: 'Elfo' },
  { id: 'muneco', nombre: 'Muñeco de nieve' },
  { id: 'pinguino', nombre: 'Pingüino' },
  { id: 'oso', nombre: 'Oso polar' },
  { id: 'galleta', nombre: 'Galleta' },
  { id: 'angel', nombre: 'Ángel' },
  { id: 'arbol', nombre: 'Arbolito' },
] as const;

export function avatarValido(value: unknown): value is string {
  return value === '' || (typeof value === 'string' && avatares.some(a => a.id === value));
}
