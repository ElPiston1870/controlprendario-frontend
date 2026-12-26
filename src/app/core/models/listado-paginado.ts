import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { catchError, Observable, of, Subject, switchMap, timer } from 'rxjs';
import { FiltrosConsulta, Pagina } from './pagina';

/** Solo conserva las filas de la página actual. Cada cambio cancela la consulta anterior. */
export abstract class ListadoPaginado<T> {
  private readonly destroyRef = inject(DestroyRef);
  private readonly traducciones = inject(TranslateService);
  private readonly consultas = new Subject<{ page: number; size: number; filtros: FiltrosConsulta; espera: number }>();
  private filtrosActuales: FiltrosConsulta = {};
  protected readonly Math = Math;
  filas: T[] = [];
  loading = false;
  error = '';
  currentPage = 1;
  pageSize = 5;
  totalItems = 0;
  totalPages = 0;

  protected abstract consultar(page: number, size: number, filtros: FiltrosConsulta): Observable<Pagina<T>>;

  constructor() {
    this.consultas.pipe(
      switchMap(consulta => {
        this.loading = true;
        this.error = '';
        return timer(consulta.espera).pipe(
          switchMap(() => this.consultar(consulta.page, consulta.size, consulta.filtros)),
          catchError(() => {
            this.error = this.traducciones.instant('SEARCH.ERROR');
            return of(null);
          })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(pagina => {
      this.loading = false;
      if (!pagina) {
        this.filas = [];
        this.totalItems = 0;
        this.totalPages = 0;
        return;
      }
      this.totalItems = pagina.totalElements;
      this.totalPages = pagina.totalPages;
      // Al eliminar la última fila de una página, volver a la última página existente.
      if (pagina.totalPages > 0 && pagina.number >= pagina.totalPages) {
        this.currentPage = pagina.totalPages;
        this.cargarPagina();
        return;
      }
      this.currentPage = pagina.totalElements ? pagina.number + 1 : 1;
      this.filas = pagina.content;
    });
  }

  cargarPagina(filtros: FiltrosConsulta = this.filtrosActuales, reiniciar = false, espera = 0): void {
    this.filtrosActuales = { ...filtros };
    if (reiniciar) this.currentPage = 1;
    this.consultas.next({ page: this.currentPage - 1, size: this.pageSize,
      filtros: { ...this.filtrosActuales }, espera });
  }

  onPageChange(page: number): void {
    if (this.loading || page < 1 || page > this.totalPages || page === this.currentPage) return;
    this.currentPage = page;
    this.cargarPagina();
  }

  cambiarTamano(size: number): void {
    this.pageSize = Number(size);
    this.cargarPagina(this.filtrosActuales, true);
  }

  get primerElemento(): number {
    return this.totalItems ? (this.currentPage - 1) * this.pageSize + 1 : 0;
  }

  get pages(): number[] {
    const start = Math.max(1, Math.min(this.currentPage - 2, this.totalPages - 4));
    const end = Math.min(this.totalPages, start + 4);
    const paginas: number[] = [];
    if (start > 1) paginas.push(1);
    if (start > 2) paginas.push(-1);
    for (let page = start; page <= end; page++) paginas.push(page);
    if (end < this.totalPages - 1) paginas.push(-1);
    if (end < this.totalPages) paginas.push(this.totalPages);
    return paginas;
  }
}
