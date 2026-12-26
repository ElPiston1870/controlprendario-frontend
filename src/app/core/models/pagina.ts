import { HttpParams } from '@angular/common/http';

export interface Pagina<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export type FiltrosConsulta = Record<string, string | number | null | undefined>;

export function parametrosPagina(page: number, size: number, filtros: FiltrosConsulta = {}): HttpParams {
  let params = new HttpParams().set('page', page).set('size', size);
  for (const [clave, valor] of Object.entries(filtros)) {
    if (clave === 'itemsPerPage' || clave === 'page' || clave === 'size') continue;
    const texto = String(valor ?? '').trim();
    if (texto) params = params.set(clave, texto);
  }
  return params;
}
