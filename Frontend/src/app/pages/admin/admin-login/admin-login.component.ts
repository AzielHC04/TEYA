import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService, UsuarioAutenticado } from '../../../core/service/auth.service';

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

  private readonly API_URL = 'https://teya-d5iz.onrender.com/api/users/login';

  email = '';
  password = '';
  cargando = false;
  mensajeError = '';

  iniciarSesionAdmin(): void {
    if (this.cargando) return;

    this.mensajeError = '';
    const correo = this.email.trim().toLowerCase();

    if (!correo || !this.password) {
      this.mensajeError = 'Ingresa tu correo administrativo y contraseña.';
      return;
    }

    this.cargando = true;

    this.http.post<RespuestaLogin>(this.API_URL, {
      email: correo,
      password: this.password
    }).subscribe({
      next: (respuesta) => {
        this.cargando = false;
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
        this.cargando = false;
        this.mensajeError =
          error.error?.mensaje ||
          error.error?.message ||
          'Credenciales administrativas incorrectas.';
      }
    });
  }
}