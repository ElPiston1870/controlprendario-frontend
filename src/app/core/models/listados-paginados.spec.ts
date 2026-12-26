import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ClienteListaComponent } from '../../clientes/components/cliente-lista/cliente-lista.component';
import { PrestamosListaComponent } from '../../prestamos/components/prestamos-lista/prestamos-lista.component';
import { PagosListaComponent } from '../../pagos/components/pagos-lista/pagos-lista.component';
import { MovimientoListaComponent } from '../../movimientos/components/movimiento-lista/movimiento-lista.component';
import { HeaderComponent } from '../../pages/components/header/header.component';
import { Cliente } from '../../clientes/models/cliente.interface';
import { environment } from '../enviroment';
import { Pagina, parametrosPagina } from './pagina';

function pagina<T>(content: T[], totalElements = content.length, number = 0, size = 5): Pagina<T> {
  const totalPages = Math.ceil(totalElements / size);
  return { content, totalElements, number, size, totalPages, first: number === 0, last: number >= totalPages - 1 };
}

describe('Listados y búsquedas con paginación del servidor', () => {
  let http: HttpTestingController;
  const ana = { idCliente: 1, nombres: 'Ana', apellidos: 'Perez', numeroDocumento: '10001' } as Cliente;
  const url = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('clientes muestra las filas recibidas de la búsqueda, no la página anterior', fakeAsync(() => {
    const component = TestBed.runInInjectionContext(() => new ClienteListaComponent());
    component.ngOnInit(); tick();
    const inicial = http.expectOne(request => request.url === `${url}/clientes/pagina`);
    expect(inicial.request.params.get('page')).toBe('0');
    inicial.flush(pagina([], 20));
    component.onPageChange(3); tick();
    http.expectOne(request => request.params.get('page') === '2').flush(pagina([], 20, 2));
    component.nombreBusqueda = 'Ana Perez';
    component.documentoBusqueda = '100';
    component.buscarClientes(true);
    tick(299); http.expectNone(request => request.url.endsWith('/pagina'));
    tick(1);
    const busqueda = http.expectOne(request => request.url === `${url}/clientes/pagina`);
    expect(busqueda.request.params.get('nombre')).toBe('Ana Perez');
    expect(busqueda.request.params.get('numeroDocumento')).toBe('100');
    expect(busqueda.request.params.get('page')).toBe('0');
    busqueda.flush(pagina([ana]));
    expect(component.clientesAPaginar).toEqual([ana]);
    expect(component.totalItems).toBe(1);
    expect(component.currentPage).toBe(1);
  }));

  it('conserva filtros al paginar y reinicia al cambiar tamaño', fakeAsync(() => {
    const component = TestBed.runInInjectionContext(() => new ClienteListaComponent());
    component.nombreBusqueda = 'Ana'; component.buscarClientes(); tick();
    http.expectOne(request => request.url.endsWith('/clientes/pagina')).flush(pagina([ana], 25));
    component.onPageChange(2); tick();
    const siguiente = http.expectOne(request => request.params.get('page') === '1');
    expect(siguiente.request.params.get('nombre')).toBe('Ana');
    siguiente.flush(pagina([ana], 25, 1));
    component.cambiarTamano(10); tick();
    const tamano = http.expectOne(request => request.params.get('size') === '10');
    expect(tamano.request.params.get('page')).toBe('0');
    expect(tamano.request.params.get('nombre')).toBe('Ana');
    tamano.flush(pagina([ana], 25, 0, 10));
    component.limpiarBusqueda(); tick();
    const limpia = http.expectOne(request => request.url.endsWith('/clientes/pagina'));
    expect(limpia.request.params.has('nombre')).toBeFalse();
    limpia.flush(pagina([]));
    expect(component.primerElemento).toBe(0);
    expect(component.pages).toEqual([]);
  }));

  it('cancela las peticiones pendientes y permite reintentar errores', fakeAsync(() => {
    const component = TestBed.runInInjectionContext(() => new ClienteListaComponent());
    component.ngOnInit(); tick();
    const anterior = http.expectOne(request => request.url.endsWith('/clientes/pagina'));
    component.nombreBusqueda = 'Ana'; component.buscarClientes(true);
    expect(anterior.cancelled).toBeTrue();
    tick(300);
    http.expectOne(request => request.url.endsWith('/clientes/pagina')).flush({}, { status: 500, statusText: 'Error' });
    expect(component.error).toBeTruthy();
    component.cargarPagina(); tick();
    http.expectOne(request => request.url.endsWith('/clientes/pagina')).flush(pagina([ana]));
    expect(component.error).toBe('');
    expect(component.clientesAPaginar).toEqual([ana]);
  }));

  it('vuelve a la última página existente después de borrar su última fila', fakeAsync(() => {
    const component = TestBed.runInInjectionContext(() => new ClienteListaComponent());
    component.currentPage = 3; component.cargarPagina(); tick();
    http.expectOne(request => request.params.get('page') === '2').flush(pagina([], 10, 2));
    tick();
    http.expectOne(request => request.params.get('page') === '1').flush(pagina([ana], 10, 1));
    expect(component.currentPage).toBe(2);
    expect(component.clientesAPaginar).toEqual([ana]);
  }));

  it('préstamos consulta solo el tipo seleccionado y conserva los importes mostrados', fakeAsync(() => {
    const component = TestBed.runInInjectionContext(() => new PrestamosListaComponent());
    component.ngOnInit(); tick();
    http.expectOne(request => request.url === `${url}/prestamos/vehiculos/pagina`).flush(pagina([{
      idPrestamo: 1, cliente: ana, montoPrestamo: 1000, capitalPagado: 100, interesPagado: 25, interesPendiente: 50
    }]));
    expect(component.prestamosAPaginar[0].totalAbonado).toBe(125);
    expect(component.prestamosAPaginar[0].saldoPendiente).toBe(950);
    component.filtrosForm.patchValue({ nombreCliente: 'Ana Perez', estado: 'ACTIVO', fechaCreacion: '2026-12-20' });
    tick(300);
    const filtro = http.expectOne(request => request.url.endsWith('/vehiculos/pagina'));
    expect(filtro.request.params.get('nombreCliente')).toBe('Ana Perez');
    expect(filtro.request.params.get('estado')).toBe('ACTIVO');
    expect(filtro.request.params.get('fechaCreacion')).toBe('2026-12-20');
    filtro.flush(pagina([]));
    component.selectTable = 'maquinas'; component.onTableChange(); tick();
    const maquinas = http.expectOne(request => request.url.endsWith('/maquinas/pagina'));
    expect(maquinas.request.params.get('page')).toBe('0');
    expect(maquinas.request.params.get('nombreCliente')).toBe('Ana Perez');
    maquinas.flush(pagina([]));
    http.expectNone(`${url}/prestamos`);
  }));

  it('pagos envía los filtros a SQL y muestra todos los métodos inicialmente', fakeAsync(() => {
    const component = TestBed.runInInjectionContext(() => new PagosListaComponent());
    component.ngOnInit(); tick();
    const inicial = http.expectOne(request => request.url === `${url}/pagos/pagina`);
    expect(inicial.request.params.has('metodoPago')).toBeFalse();
    inicial.flush(pagina([]));
    component.filtrosForm.patchValue({ nombreCliente: '10001', tipoPago: 'INTERES', metodoPago: 'TRANSFERENCIA', fechaPago: '2026-12-20' });
    tick(300);
    const filtro = http.expectOne(request => request.url === `${url}/pagos/pagina`);
    expect(filtro.request.params.get('metodoPago')).toBe('TRANSFERENCIA');
    expect(filtro.request.params.get('fechaPago')).toBe('2026-12-20');
    filtro.flush(pagina([]));
    component.selectTable = 'maquinas'; component.onTableChange(); tick();
    http.expectOne(request => request.url === `${url}/pagos/maquina/pagina`).flush(pagina([]));
  }));

  it('movimientos pagina sin reducir el balance global a las filas visibles', fakeAsync(() => {
    const component = TestBed.runInInjectionContext(() => new MovimientoListaComponent());
    component.ngOnInit(); tick();
    http.expectOne(`${url}/movimientos/balance`).flush({ total: 9999 });
    const inicial = http.expectOne(request => request.url === `${url}/movimientos/pagina`);
    expect(inicial.request.params.get('size')).toBe('10');
    inicial.flush(pagina([], 50, 0, 10));
    component.filtrosForm.patchValue({ tipoMovimiento: 'ENTRADA', fechaMovimiento: '2026-12-20' }); tick(300);
    const filtro = http.expectOne(request => request.url === `${url}/movimientos/pagina`);
    expect(filtro.request.params.get('tipoMovimiento')).toBe('ENTRADA');
    filtro.flush(pagina([]));
    expect(component.balance.total).toBe(9999);
  }));

  it('el encabezado mantiene visibles los vehículos aunque no encuentre máquinas', fakeAsync(() => {
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.searchTerm = 'Ana'; component.onSearchInput(); tick(300);
    const vehiculos = http.expectOne(request => request.url.endsWith('/vehiculos/pagina'));
    const maquinas = http.expectOne(request => request.url.endsWith('/maquinas/pagina'));
    expect(vehiculos.request.params.get('size')).toBe('10');
    vehiculos.flush(pagina([{ idPrestamo: 1, cliente: ana, vehiculo: { placa: 'ABC123' } }]));
    maquinas.flush(pagina([]));
    fixture.detectChanges();
    expect(component.showResults).toBeTrue();
    expect(component.searchResults.length).toBe(1);
    expect(fixture.nativeElement.querySelector('.dropdown-menu.show')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.resultado-prestamo').length).toBe(1);
    component.searchTerm = ''; component.onSearchInput();
    expect(component.showResults).toBeFalse();
    expect(component.searchResults).toEqual([]);
  }));

  it('clientes actualiza la tabla al escribir sin solicitudes adicionales por fila', fakeAsync(() => {
    const fixture = TestBed.createComponent(ClienteListaComponent);
    fixture.detectChanges(); tick();
    const clientes = Array.from({ length: 5 }, (_, index) => ({ ...ana, idCliente: index + 1 }));
    http.expectOne(request => request.url.endsWith('/clientes/pagina')).flush(pagina(clientes, 30));
    fixture.detectChanges(); tick();
    expect(fixture.nativeElement.querySelectorAll('tbody > tr').length).toBe(5);
    http.expectNone(request => /\/clientes\/\d+$/.test(request.url));
    const input: HTMLInputElement = fixture.nativeElement.querySelector('.buscador_tabla input');
    input.value = 'Luis'; input.dispatchEvent(new Event('input'));
    fixture.detectChanges(); tick(300);
    const busqueda = http.expectOne(request => request.url.endsWith('/clientes/pagina'));
    expect(busqueda.request.params.get('nombre')).toBe('Luis');
    busqueda.flush(pagina([{ ...ana, idCliente: 99, nombres: 'Luis' }]));
    fixture.detectChanges(); tick();
    expect(fixture.nativeElement.querySelectorAll('tbody > tr').length).toBe(1);
    expect(fixture.nativeElement.querySelector('tbody').textContent).toContain('Luis');
    expect(fixture.nativeElement.querySelector('tbody').textContent).not.toContain('Ana');
    http.expectNone(request => /\/clientes\/\d+$/.test(request.url));
  }));

  it('codifica filtros sin enviar campos vacíos ni controles de presentación', () => {
    const params = parametrosPagina(2, 25, { nombre: ' Ana & Luis ', numeroDocumento: ' ', itemsPerPage: 5 });
    expect(params.get('nombre')).toBe('Ana & Luis');
    expect(params.has('numeroDocumento')).toBeFalse();
    expect(params.has('itemsPerPage')).toBeFalse();
    expect(params.get('page')).toBe('2');
  });
});

