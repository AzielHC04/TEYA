import {
  Component,
  OnInit,
  inject,
  PLATFORM_ID
} from '@angular/core';

import {
  CommonModule,
  isPlatformBrowser
} from '@angular/common';

import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-pedidos',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './pedidos.component.html',
  styleUrl: './pedidos.component.css'
})
export class PedidosComponent implements OnInit {

  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private router = inject(Router);

  pedidos: any[] = [];
  cargando: boolean = true;
  mensajeError: string = '';

  readonly pasosSeguimiento = [
    { paso: 1, label: 'Pagado' },
    { paso: 2, label: 'Pendiente de envío' },
    { paso: 3, label: 'En camino' },
    { paso: 4, label: 'Entregado' }
  ];

  ngOnInit(): void {
    this.cargarHistorialPedidos();
  }

  cargarHistorialPedidos(): void {
    if (!isPlatformBrowser(this.platformId)) {
      this.cargando = false;
      return;
    }

    const usuarioGuardado = localStorage.getItem('usuario');
    let userId = '';

    if (usuarioGuardado) {
      try {
        const sesion = JSON.parse(usuarioGuardado);
        const datos = (sesion.usuario && typeof sesion.usuario === 'object')
          ? sesion.usuario
          : (sesion.user && typeof sesion.user === 'object')
            ? sesion.user
            : sesion;

        userId = datos.id || sesion.id || '';
      } catch (e) {
        console.error('Error al leer el usuario:', e);
      }
    }

    if (!userId) {
      this.cargando = false;
      this.mensajeError = 'Debes iniciar sesión para ver tus pedidos.';
      this.router.navigate(['/login']);
      return;
    }

    this.http.get<any[]>(`https://teya-d5iz.onrender.com/api/orders/user/${userId}`).subscribe({
      next: (data) => {
        this.pedidos = data || [];
        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al obtener los pedidos:', err);
        this.mensajeError = 'No se pudo cargar tu historial de pedidos.';
        this.cargando = false;
      }
    });
  }

  obtenerTextoEstado(status: string): string {
    switch (status?.toUpperCase()) {
      case 'PENDING':
      case 'PENDIENTE':
      case 'PAID':
      case 'PAGADO':
      case 'PREPARING':
      case 'PREPARANDO':
        return 'Pendiente de envío';
      case 'SHIPPED':
      case 'ENVIADO':
        return 'En camino';
      case 'DELIVERED':
      case 'ENTREGADO':
        return 'Entregado';
      case 'CANCELLED':
      case 'CANCELADO':
        return 'Cancelado';
      default:
        return status || 'Pendiente de envío';
    }
  }

  obtenerPasoActual(status: string): number {
    switch (status?.toUpperCase()) {
      case 'PENDING':
      case 'PENDIENTE':
      case 'PAID':
      case 'PAGADO':
      case 'PREPARING':
      case 'PREPARANDO':
        return 2; // Paso 1 (Pagado) completado, Paso 2 (Pendiente de envío) activo
      case 'SHIPPED':
      case 'ENVIADO':
        return 3; // En camino
      case 'DELIVERED':
      case 'ENTREGADO':
        return 4; // Entregado
      case 'CANCELLED':
      case 'CANCELADO':
        return -1;
      default:
        return 2;
    }
  }
}