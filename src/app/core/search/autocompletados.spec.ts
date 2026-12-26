import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { Cliente } from '../../clientes/models/cliente.interface';
import { PrestamosCrearComponent } from '../../prestamos/components/prestamos-crear/prestamos-crear.component';
import { PrestamosCrearAgroComponent } from '../../prestamos/components/prestamos-crear-agro/prestamos-crear.component';
import { PrestamosEditarComponent } from '../../prestamos/components/prestamos-editar/prestamos-editar.component';
import { PrestamosMaquinaEditarComponent } from '../../prestamos/components/prestamos-editar-agro/prestamos-editar.component';
import { PagosCrearComponent } from '../../pagos/components/pagos-crear/pagos-crear.component';
import { PagosCrearMaquinaComponent } from '../../pagos/components/pagos-crear-maquina/pagos-crear.component';

const ana = { idCliente: 1, nombres: 'Ana', apellidos: 'Perez', numeroDocumento: '10001' } as Cliente;
function pagina(content: unknown[]) {
  return { content, number: 0, size: 10, totalElements: content.length, totalPages: 1, first: true, last: true };
}

describe('Autocompletados de formularios', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  for (const tipo of [PrestamosCrearComponent, PrestamosCrearAgroComponent, PrestamosEditarComponent, PrestamosMaquinaEditarComponent]) {
    it(`${tipo.name}: busca por término, se recupera de errores y no reabre la selección`, fakeAsync(() => {
      const component = TestBed.runInInjectionContext(() => new tipo());
      component.ngOnInit();
      component.buscadorControl.setValue('Ana'); tick(300);
      const fallo = http.expectOne(request => request.url.endsWith('/clientes/pagina'));
      expect(fallo.request.params.get('termino')).toBe('Ana');
      expect(fallo.request.params.get('size')).toBe('10');
      fallo.flush({}, { status: 500, statusText: 'Error' });
      expect(component.errorBusqueda).toBeTrue();
      component.buscadorControl.setValue('Ana Perez'); tick(300);
      http.expectOne(request => request.url.endsWith('/clientes/pagina')).flush(pagina([ana]));
      expect(component.clientesEncontrados).toEqual([ana]);
      expect(component.mostrarResultados).toBeTrue();
      component.seleccionarCliente(ana); tick(300);
      expect(component.loanForm.value.idCliente).toBe(1);
      expect(component.mostrarResultados).toBeFalse();
      http.expectNone(request => request.url.endsWith('/clientes/pagina'));
      component.buscadorControl.setValue('Luis');
      expect(component.clienteSeleccionado).toBeNull();
      expect(component.loanForm.value.idCliente).toBe('');
      component.buscadorControl.setValue(''); tick(300);
      expect(component.mostrarResultados).toBeFalse();
      expect(component.buscando).toBeFalse();
    }));
  }

  for (const tipo of [PagosCrearComponent, PagosCrearMaquinaComponent]) {
    it(`${tipo.name}: limita sugerencias, cancela al seleccionar y permite nuevas búsquedas`, fakeAsync(() => {
      const component = TestBed.runInInjectionContext(() => new tipo());
      component.pagoForm.get('busquedaPrestamo')!.setValue('1'); tick(300);
      const request = http.expectOne(request => request.url.endsWith('/pagina'));
      expect(request.request.params.get('size')).toBe('10');
      const prestamo = { idPrestamo: 1, idPrestamoMaquina: 1, cliente: ana, montoPrestamo: 1000,
        capitalPagado: 100, interesPagado: 25, capitalPendiente: 900, interesPendiente: 50 };
      request.flush(pagina([prestamo]));
      expect(component.prestamosEncontrados.length).toBe(1);
      component.seleccionarPrestamo(prestamo); tick(300);
      expect(component.prestamosEncontrados).toEqual([]);
      expect(component.prestamoSeleccionado!.totalPagado).toBe(125);
      expect(component.prestamoSeleccionado!.totalPendiente).toBe(950);
      http.expectNone(request => request.url.endsWith('/pagina'));
      component.pagoForm.get('busquedaPrestamo')!.setValue('Otro'); tick(300);
      expect(component.prestamoSeleccionado).toBeNull();
      http.expectOne(request => request.url.endsWith('/pagina')).flush({}, { status: 500, statusText: 'Error' });
      expect(component.errorBusqueda).toBeTrue();
      component.pagoForm.get('busquedaPrestamo')!.setValue('Ana'); tick(300);
      http.expectOne(request => request.url.endsWith('/pagina')).flush(pagina([prestamo]));
      expect(component.errorBusqueda).toBeFalse();
      expect(component.prestamosEncontrados.length).toBe(1);
    }));
  }
});
