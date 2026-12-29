/** Cuántos caracteres van de los que caben. */
export const Count = ({ value, max }: { value: string; max: number }) => (
  <small className={value.length >= max ? 'count is-full' : 'count'}>
    {value.length} de {max}
  </small>
);
