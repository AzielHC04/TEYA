import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterOutlet, RouterLinkActive, NavigationEnd } from '@angular/router';
import { AuthService } from '../../../core/service/auth.service';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterOutlet, RouterLinkActive],
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.css']
})
export class AdminLayoutComponent implements OnInit {
  public authService = inject(AuthService);
  private router = inject(Router);

  productosDesplegado: boolean = false;
  vistaActualProductos: string = 'registrar';

  reportesDesplegado: boolean = false;
  vistaActualReportes: string = 'ventas';

  ngOnInit(): void {
    this.sincronizarEstadoMenu(this.router.url);

    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.sincronizarEstadoMenu(event.urlAfterRedirects);
      });
  }

  private sincronizarEstadoMenu(url: string): void {
    if (url.includes('/admin/productos')) {
      this.productosDesplegado = true;
      this.vistaActualProductos = url.includes('vista=banners') ? 'banners' : 'registrar';
    }

    if (url.includes('/admin/reportes')) {
      this.reportesDesplegado = true;
      this.vistaActualReportes = url.includes('vista=envios') ? 'envios' : 'ventas';
    }
  }

  alClicEnProductos(): void {
    this.productosDesplegado = true;
    this.vistaActualProductos = 'registrar';
  }

  toggleSubmenuProductos(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.productosDesplegado = !this.productosDesplegado;
  }

  alClicEnReportes(): void {
    this.reportesDesplegado = true;
    this.vistaActualReportes = 'ventas';
  }

  toggleSubmenuReportes(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.reportesDesplegado = !this.reportesDesplegado;
  }

  obtenerIniciales(nombre?: string): string {
    if (!nombre) return 'AD';
    const partes = nombre.trim().split(' ');
    if (partes.length >= 2) {
      return (partes[0][0] + partes[1][0]).toUpperCase();
    }
    return nombre.substring(0, 2).toUpperCase();
  }
}