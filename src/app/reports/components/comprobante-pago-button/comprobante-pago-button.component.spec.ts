import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../core/enviroment';
import { ComprobantePagoButtonComponent } from './comprobante-pago-button.component';

describe('Botón del comprobante de pago', () => {
  let http: HttpTestingController;
  const ruta = `${environment.apiUrl}/reportes/comprobante-pago/41`;
  const pdf = new Blob(['%PDF-1.5\ncomprobante'], { type: 'application/pdf' });

  function ventana() {
    const preview = { closed: false, opener: {}, location: { href: 'about:blank' }, close: jasmine.createSpy() };
    preview.close.and.callFake(() => preview.closed = true);
    return preview;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('abre el PDF en una pestaña y conserva la URL mientras carga el visor', fakeAsync(() => {
    const preview = ventana();
    const abrir = spyOn(window, 'open').and.returnValue(preview as unknown as Window);
    spyOn(URL, 'createObjectURL').and.returnValue('blob:comprobante');
    const liberar = spyOn(URL, 'revokeObjectURL');
    const fixture = TestBed.createComponent(ComprobantePagoButtonComponent);
    fixture.componentRef.setInput('pagoId', 41);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(abrir).toHaveBeenCalledWith('about:blank', '_blank');
    expect(fixture.componentInstance.loading).toBeTrue();
    const request = http.expectOne(ruta);
    expect(request.request.responseType).toBe('blob');
    request.flush(pdf);
    expect(preview.location.href).toBe('blob:comprobante');
    expect(preview.opener).toBeNull();
    expect(preview.close).not.toHaveBeenCalled();
    expect(fixture.componentInstance.loading).toBeFalse();
    tick(59_999); expect(liberar).not.toHaveBeenCalled();
    tick(1); expect(liberar).toHaveBeenCalledWith('blob:comprobante');
  }));

  it('usa la ruta de comprobantes de máquinas', fakeAsync(() => {
    const preview = ventana();
    spyOn(window, 'open').and.returnValue(preview as unknown as Window);
    spyOn(URL, 'createObjectURL').and.returnValue('blob:maquina');
    spyOn(URL, 'revokeObjectURL');
    const fixture = TestBed.createComponent(ComprobantePagoButtonComponent);
    fixture.componentRef.setInput('pagoId', 87);
    fixture.componentRef.setInput('tipo', 'maquinas');
    fixture.componentInstance.generar();
    http.expectOne(`${environment.apiUrl}/reportes/comprobante-pago-maquina/87`).flush(pdf);
    expect(preview.location.href).toBe('blob:maquina');
    tick(60_000);
  }));

  it('impide solicitudes duplicadas durante la generación', fakeAsync(() => {
    const preview = ventana();
    const abrir = spyOn(window, 'open').and.returnValue(preview as unknown as Window);
    const fixture = TestBed.createComponent(ComprobantePagoButtonComponent);
    fixture.componentRef.setInput('pagoId', 41);
    fixture.componentInstance.generar();
    fixture.componentInstance.generar();
    expect(abrir).toHaveBeenCalledTimes(1);
    http.expectOne(ruta).flush(new Blob(['Error'], { type: 'text/plain' }), { status: 500, statusText: 'Error' });
    expect(preview.close).toHaveBeenCalled();
    expect(fixture.componentInstance.loading).toBeFalse();
  }));

  it('muestra el error y permite reintentar sin dejar una pestaña vacía', fakeAsync(() => {
    const primera = ventana(); const segunda = ventana();
    spyOn(window, 'open').and.returnValues(primera as unknown as Window, segunda as unknown as Window);
    spyOn(URL, 'createObjectURL').and.returnValue('blob:reintento');
    spyOn(URL, 'revokeObjectURL');
    const fixture = TestBed.createComponent(ComprobantePagoButtonComponent);
    fixture.componentRef.setInput('pagoId', 41);
    fixture.componentInstance.generar();
    http.expectOne(ruta).flush(new Blob(['Error']), { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('PAYMENT_RECEIPT.ERROR');
    expect(primera.close).toHaveBeenCalled();
    fixture.componentInstance.generar();
    http.expectOne(ruta).flush(pdf);
    expect(fixture.componentInstance.error).toBe('');
    expect(segunda.location.href).toBe('blob:reintento');
    tick(60_000);
  }));

  it('avisa si el navegador bloquea las ventanas emergentes', () => {
    spyOn(window, 'open').and.returnValue(null);
    const fixture = TestBed.createComponent(ComprobantePagoButtonComponent);
    fixture.componentRef.setInput('pagoId', 41);
    fixture.componentInstance.generar();
    expect(fixture.componentInstance.error).toBe('PAYMENT_RECEIPT.POPUP_BLOCKED');
    http.expectNone(ruta);
  });

  it('cancela la petición y cierra la pestaña pendiente al abandonar la vista', () => {
    const preview = ventana();
    spyOn(window, 'open').and.returnValue(preview as unknown as Window);
    const fixture = TestBed.createComponent(ComprobantePagoButtonComponent);
    fixture.componentRef.setInput('pagoId', 41);
    fixture.componentInstance.generar();
    const request = http.expectOne(ruta);
    fixture.destroy();
    expect(request.cancelled).toBeTrue();
    expect(preview.close).toHaveBeenCalled();
  });

  it('rechaza una respuesta vacía o que no sea PDF', () => {
    const preview = ventana();
    spyOn(window, 'open').and.returnValue(preview as unknown as Window);
    const url = spyOn(URL, 'createObjectURL');
    const fixture = TestBed.createComponent(ComprobantePagoButtonComponent);
    fixture.componentRef.setInput('pagoId', 41);
    fixture.componentInstance.generar();
    http.expectOne(ruta).flush(new Blob(['<html>Error</html>'], { type: 'text/html' }));
    expect(url).not.toHaveBeenCalled();
    expect(preview.close).toHaveBeenCalled();
    expect(fixture.componentInstance.error).toBe('PAYMENT_RECEIPT.ERROR');
  });
});
