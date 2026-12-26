import { Component, DestroyRef, ElementRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, map, Subject } from 'rxjs';
import { SidebarService } from '../../services/sidebar.service';
import { PrestamoService } from '../../../prestamos/services/prestamo.service';
import { Maquina, Prestamo } from '../../../prestamos/models/prestamo.interface';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { busquedaDinamica } from '../../../core/search/busqueda-dinamica';
import { ThemeToggleComponent } from '../../../core/appearance/theme-toggle.component';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, TranslateModule, ThemeToggleComponent],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css'
})
export class HeaderComponent implements OnInit {
  private readonly fin = inject(DestroyRef);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  userName = '';
  userRole = '';
  searchTerm = '';
  searchResults: Prestamo[] = [];
  searchResultsMaquinas: Maquina[] = [];
  showResults = false;
  searching = false;
  searchError = false;
  private readonly searchSubject = new Subject<string>();

  constructor(readonly sidebarService: SidebarService, private router: Router,
    private prestamoService: PrestamoService, private translateService: TranslateService) {}

  ngOnInit(): void {
    this.userName = 'Usuario';
    this.userRole = this.translateService.instant('ROLES.ADMIN');
    busquedaDinamica<Prestamo | Maquina>(this.searchSubject, termino => forkJoin({
      vehiculos: this.prestamoService.buscarPrestamos('vehiculo', termino, ''),
      maquinas: this.prestamoService.buscarPrestamos('maquina', termino, '')
    }).pipe(map(resultado => [...resultado.vehiculos, ...resultado.maquinas])), 1)
      .pipe(takeUntilDestroyed(this.fin)).subscribe(estado => {
        this.searchResults = estado.resultados.filter((item): item is Prestamo => !('idPrestamoMaquina' in item));
        this.searchResultsMaquinas = estado.resultados.filter((item): item is Maquina => 'idPrestamoMaquina' in item);
        this.searching = estado.buscando;
        this.searchError = estado.error;
        this.showResults = !!estado.termino;
      });
  }

  toggleSidebar(): void { this.sidebarService.toggleSidebar(); }
  logout(): void { this.router.navigate(['/']); }
  onSearchInput(): void { this.searchSubject.next(this.searchTerm); }

  cerrarBusqueda(): void {
    this.searchSubject.next('');
    this.showResults = false;
  }

  selectPrestamo(prestamo: Prestamo): void {
    this.router.navigate(['/prestamos/ver', prestamo.idPrestamo]);
    this.searchTerm = '';
    this.cerrarBusqueda();
  }

  selectPrestamoMaquina(prestamo: Maquina): void {
    this.router.navigate(['/prestamos/maquina/ver', prestamo.idPrestamoMaquina]);
    this.searchTerm = '';
    this.cerrarBusqueda();
  }

  alSalir(event: FocusEvent): void {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) this.cerrarBusqueda();
  }

  navegarResultados(event: KeyboardEvent): void {
    if (event.key === 'Escape') { this.cerrarBusqueda(); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const botones = Array.from(this.elemento.nativeElement.querySelectorAll<HTMLButtonElement>('.resultado-prestamo'));
    if (!botones.length || !this.showResults) return;
    event.preventDefault();
    const actual = botones.indexOf(this.elemento.nativeElement.ownerDocument.activeElement as HTMLButtonElement);
    const siguiente = event.key === 'ArrowDown' ? (actual + 1) % botones.length
      : (actual <= 0 ? botones.length - 1 : actual - 1);
    botones[siguiente].focus();
  }
}
