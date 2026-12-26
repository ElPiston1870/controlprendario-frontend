import { catchError, map, Observable, of, switchMap, timer } from 'rxjs';

export interface EstadoBusqueda<T> {
  termino: string;
  resultados: T[];
  buscando: boolean;
  error: boolean;
}

/** Emite el estado inicial inmediatamente para borrar resultados y cancelar consultas obsoletas. */
export function busquedaDinamica<T>(origen: Observable<string | null>,
  consultar: (termino: string) => Observable<T[]>, minimo = 2): Observable<EstadoBusqueda<T>> {
  return origen.pipe(
    map(valor => (valor ?? '').trim()),
    switchMap(termino => new Observable<EstadoBusqueda<T>>(subscriber => {
      const valido = termino.length >= minimo;
      subscriber.next({ termino, resultados: [], buscando: valido, error: false });
      if (!valido) {
        subscriber.complete();
        return;
      }
      return timer(300).pipe(
        switchMap(() => consultar(termino)),
        map(resultados => ({ termino, resultados, buscando: false, error: false })),
        catchError(() => of({ termino, resultados: [] as T[], buscando: false, error: true }))
      ).subscribe(subscriber);
    }))
  );
}
