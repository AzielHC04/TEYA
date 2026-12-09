import { Component, inject, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService, UsuarioAutenticado } from '../../../core/service/auth.service';
import { finalize } from 'rxjs/operators';

interface RespuestaLogin {
  mensaje: string;
  usuario: UsuarioAutenticado;
}

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-login.component.html',
  styleUrls: ['./admin-login.component.css']
})
export class AdminLoginComponent {
  private http = inject(HttpClient);
  private router = inject(Router);
  private authService = inject(AuthService);

  @ViewChild('emailInput') emailInput!: ElementRef<HTMLInputElement>;
  @ViewChild('passInput') passInput!: ElementRef<HTMLInputElement>;

  private readonly API_URL = 'https://teya-d5iz.onrender.com/api/users/login';

  email = '';
  password = '';
  cargando = false;
  mensajeError = '';

  iniciarSesionAdmin(): void {
    if (this.cargando) return;

    this.mensajeError = '';

    // Toma tanto el modelo de Angular como el valor real del DOM por si Chrome autocompletó sin disparar input
    const valorEmailDom = this.emailInput?.nativeElement?.value || '';
    const valorPassDom = this.passInput?.nativeElement?.value || '';

    const correo = (this.email || valorEmailDom).trim().toLowerCase();
    const clave = this.password || valorPassDom;

    if (!correo || !clave) {
      this.mensajeError = 'Ingresa tu correo administrativo y contraseña.';
      return;
    }

    this.cargando = true;

    this.http.post<RespuestaLogin>(this.API_URL, {
      email: correo,
      password: clave
    })
    .pipe(finalize(() => (this.cargando = false)))
    .subscribe({
      next: (respuesta) => {
        const usuario = respuesta?.usuario;

        if (!usuario || !usuario.id) {
          this.mensajeError = 'El servidor no devolvió los datos de la cuenta.';
          return;
        }

        if (usuario.role !== 'ADMIN') {
          this.mensajeError = 'Acceso denegado. Esta cuenta no tiene permisos de administrador.';
          return;
        }

        this.authService.login(usuario);
        this.password = '';
        this.router.navigateByUrl('/admin/tablas');
      },
      error: (error) => {
        console.error('Error en login admin:', error);
        this.mensajeError =
          error.error?.mensaje ||
          error.error?.message ||
          'No se pudo iniciar sesión. Verifica tus datos o espera unos segundos si el servidor está iniciando.';
      }
    });
  }
}