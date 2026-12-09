import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  PLATFORM_ID
} from '@angular/core';
import {
  CommonModule,
  isPlatformBrowser
} from '@angular/common';
import {
  Router,
  RouterLink
} from '@angular/router';
import {
  FormBuilder,
  ReactiveFormsModule,
  FormsModule,
  Validators
} from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import {
  CartService,
  CartItem
} from '../../core/service/cart.service';
import { NotificationService } from '../../core/service/notification.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-carrito',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    FormsModule
  ],
  templateUrl: './carrito.component.html',
  styleUrls: ['./carrito.component.css']
})
export class CarritoComponent implements OnInit, OnDestroy {

  private router = inject(Router);
  private fb = inject(FormBuilder);
  private cartService = inject(CartService);
  private platformId = inject(PLATFORM_ID);
  private http = inject(HttpClient);
  private notificacion = inject(NotificationService);

  private cartSub?: Subscription;
  private formSub?: Subscription;

  carrito: CartItem[] = [];
  total: number = 0;
  direccionGuardada: boolean = false;

  // Direcciones guardadas del perfil del usuario
  direccionesGuardadasUsuario: any[] = [];
  direccionSeleccionadaId: string = '';

  estados: string[] = [
    'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas',
    'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México',
    'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit',
    'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí',
    'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'
  ];

  direccionForm = this.fb.group({
    correo: ['', [Validators.required, Validators.email]],
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    telefono: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
    calle: ['', Validators.required],
    numero: ['S/N'],
    interior: [''],
    colonia: ['', Validators.required],
    ciudad: ['', Validators.required],
    estado: ['', Validators.required],
    codigoPostal: ['', [Validators.required, Validators.pattern(/^[0-9]{5}$/)]],
    referencias: ['']
  });

  ngOnInit(): void {
    this.cartSub = this.cartService.cartItems$.subscribe({
      next: (items: CartItem[]) => {
        this.carrito = [...items];
        this.calcularTotal();
      },
      error: (error) => console.error('Error al recibir el carrito:', error)
    });

    if (isPlatformBrowser(this.platformId)) {
      this.cargarDatosUsuarioLogueado();
      this.cargarDireccionesGuardadas();
    }

    this.formSub = this.direccionForm.valueChanges.subscribe(() => {
      if (!this.direccionSeleccionadaId) {
        this.direccionGuardada = false;
      }
    });
  }

  ngOnDestroy(): void {
    this.cartSub?.unsubscribe();
    this.formSub?.unsubscribe();
  }

  get cantidadProductos(): number {
    return this.carrito.reduce((total, item) => total + item.cantidad, 0);
  }

  calcularTotal(): void {
    this.total = this.carrito.reduce((acumulado, item) => {
      const precio = Number(item.producto.precio) || 0;
      const cantidad = Number(item.cantidad) || 0;
      return acumulado + (precio * cantidad);
    }, 0);
  }

  aumentarCantidad(item: CartItem): void {
    const res = this.cartService.actualizarCantidad(item.producto.id, item.cantidad + 1, item.producto.stock);
    if (!res.exito) {
      this.notificacion.mostrarError('Límite de inventario', res.mensaje);
    }
  }

  disminuirCantidad(item: CartItem): void {
    if (item.cantidad <= 1) return;
    const res = this.cartService.actualizarCantidad(item.producto.id, item.cantidad - 1, item.producto.stock);
    if (!res.exito) {
      this.notificacion.mostrarError('No se pudo actualizar', res.mensaje);
    }
  }

  eliminarItem(item: CartItem): void {
    this.notificacion.confirmar(
      '¿Eliminar producto?',
      `¿Deseas eliminar "${item.producto.nombre}" de tu carrito?`,
      () => {
        const res = this.cartService.removerItem(item.producto.id);
        if (!res.exito) {
          this.notificacion.mostrarError('No se pudo eliminar', res.mensaje);
        } else {
          this.notificacion.mostrarInfo(
            'Producto eliminado',
            `"${item.producto.nombre}" fue retirado de tu carrito.`,
            2000
          );
        }
      },
      'Sí, eliminar',
      'Cancelar'
    );
  }

  campoInvalido(nombre: string): boolean {
    const campo = this.direccionForm.get(nombre);
    return !!(campo && campo.invalid && (campo.touched || campo.dirty));
  }

  cargarDatosUsuarioLogueado(): void {
    const usuarioGuardado = localStorage.getItem('usuario');
    if (!usuarioGuardado) return;
    try {
      const u = JSON.parse(usuarioGuardado);
      const datos = u.usuario || u.user || u;
      this.direccionForm.patchValue({
        correo: datos.correo || datos.email || '',
        nombre: [datos.nombre, datos.apellidos].filter(Boolean).join(' ') || datos.nombreCompleto || '',
        telefono: datos.telefono || datos.phone || ''
      }, { emitEvent: false });
    } catch {}
  }

  cargarDireccionesGuardadas(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const usuarioGuardado = localStorage.getItem('usuario');
    let userId = '';
    if (usuarioGuardado) {
      try {
        const u = JSON.parse(usuarioGuardado);
        userId = u.id || u.usuario?.id || u.user?.id || '';
      } catch {}
    }

    if (!userId) return;

    this.http.get<any[]>(`https://teya-d5iz.onrender.com/api/addresses/user/${userId}`).subscribe({
      next: (direcciones) => {
        this.direccionesGuardadasUsuario = direcciones || [];
        if (this.direccionesGuardadasUsuario.length > 0) {
          const principal = this.direccionesGuardadasUsuario.find(d => d.esPrincipal) || this.direccionesGuardadasUsuario[0];
          this.aplicarDireccionGuardada(principal);
        }
      },
      error: (err) => console.error('Error al cargar direcciones desde el servidor:', err)
    });
  }

  seleccionarDireccionGuardada(event: any): void {
    const direccionId = event.target.value;
    this.direccionSeleccionadaId = direccionId;

    if (!direccionId) {
      this.direccionGuardada = false;
      return;
    }

    const encontrada = this.direccionesGuardadasUsuario.find(d => d.id === direccionId);
    if (encontrada) {
      this.aplicarDireccionGuardada(encontrada);
    }
  }

  private aplicarDireccionGuardada(dir: any): void {
    this.direccionSeleccionadaId = dir.id;
    this.direccionForm.patchValue({
      calle: dir.calle || '',
      numero: dir.numero || 'S/N',
      colonia: dir.colonia || '',
      ciudad: dir.ciudad || '',
      estado: dir.estado || '',
      codigoPostal: dir.codigoPostal || ''
    }, { emitEvent: false });

    this.direccionGuardada = true;
  }

  guardarDireccion(): void {
    if (this.direccionForm.invalid) {
      this.direccionForm.markAllAsTouched();
      this.notificacion.mostrarError(
        'Campos incompletos',
        'Por favor, completa todos los campos obligatorios del formulario de envío.'
      );
      return;
    }

    const usuarioGuardado = localStorage.getItem('usuario');
    let userId = '';
    if (usuarioGuardado) {
      try {
        const u = JSON.parse(usuarioGuardado);
        userId = u.id || u.usuario?.id || u.user?.id || '';
      } catch {}
    }

    if (!userId) {
      this.notificacion.mostrarInfo(
        'Inicia sesión',
        'Debes iniciar sesión para guardar tu dirección de entrega.'
      );
      this.router.navigate(['/login']);
      return;
    }

    const formValues = this.direccionForm.getRawValue();
    const calleCompleta = [
      formValues.calle,
      formValues.numero && formValues.numero !== 'S/N' ? `#${formValues.numero}` : '',
      formValues.interior ? `Int. ${formValues.interior}` : '',
      formValues.referencias ? `(${formValues.referencias})` : ''
    ].filter(Boolean).join(' ');

    const payload = {
      userId,
      calle: calleCompleta,
      colonia: formValues.colonia,
      ciudad: formValues.ciudad,
      estado: formValues.estado,
      codigoPostal: formValues.codigoPostal,
      esPrincipal: true
    };

    this.http.post('https://teya-d5iz.onrender.com/api/addresses', payload).subscribe({
      next: () => {
        this.direccionGuardada = true;
        this.notificacion.mostrarExito(
          '¡Dirección guardada!',
          'Tu dirección de envío se registró correctamente en tu cuenta.'
        );
        this.cargarDireccionesGuardadas();
      },
      error: (err) => {
        console.error('Error al guardar dirección:', err);
        this.notificacion.mostrarError(
          'Error al guardar',
          'No se pudo guardar la dirección en el servidor. Inténtalo de nuevo.'
        );
      }
    });
  }

  // PROCEDER AL PAGO Y REDIRIGIR A MIS PEDIDOS (/orders) O A CLIP
  procederAlPago(): void {
    if (this.carrito.length === 0) {
      this.notificacion.mostrarInfo(
        'Carrito vacío',
        'Agrega al menos un producto a tu carrito para continuar con la compra.'
      );
      return;
    }

    if (!isPlatformBrowser(this.platformId)) return;

    const usuarioGuardado = localStorage.getItem('usuario');
    let userId = '';
    if (usuarioGuardado) {
      try {
        const u = JSON.parse(usuarioGuardado);
        userId = u.id || u.usuario?.id || u.user?.id || '';
      } catch {}
    }

    if (!userId) {
      this.notificacion.mostrarInfo(
        'Inicia sesión',
        'Para realizar tu compra, primero debes iniciar sesión en tu cuenta.'
      );
      this.router.navigate(['/login']);
      return;
    }

    const tieneDireccionValida = this.direccionGuardada || (this.direccionSeleccionadaId !== '') || this.direccionForm.valid;

    if (!tieneDireccionValida) {
      this.direccionForm.markAllAsTouched();
      this.notificacion.mostrarError(
        'Falta dirección de entrega',
        'Por favor selecciona una dirección guardada o completa los datos del formulario.'
      );
      return;
    }

    // Si escribió una dirección nueva y aún no estaba guardada en BD, la guardamos primero para que aparezca en su guía de envío
    if (!this.direccionGuardada && !this.direccionSeleccionadaId && this.direccionForm.valid) {
      const formValues = this.direccionForm.getRawValue();
      const calleCompleta = [
        formValues.calle,
        formValues.numero && formValues.numero !== 'S/N' ? `#${formValues.numero}` : '',
        formValues.interior ? `Int. ${formValues.interior}` : '',
        formValues.referencias ? `(${formValues.referencias})` : ''
      ].filter(Boolean).join(' ');

      const addressPayload = {
        userId,
        calle: calleCompleta,
        colonia: formValues.colonia,
        ciudad: formValues.ciudad,
        estado: formValues.estado,
        codigoPostal: formValues.codigoPostal,
        esPrincipal: true
      };

      this.http.post('https://teya-d5iz.onrender.com/api/addresses', addressPayload).subscribe({
        next: () => this.enviarOrdenAlServidor(userId),
        error: () => this.enviarOrdenAlServidor(userId)
      });
    } else {
      this.enviarOrdenAlServidor(userId);
    }
  }

  private enviarOrdenAlServidor(userId: string): void {
    const payload = {
      userId: userId,
      items: this.carrito.map(item => ({
        productId: item.producto.id,
        quantity: item.cantidad,
        price: Number(item.producto.precio)
      })),
      total: this.total
    };

    this.http.post('https://teya-d5iz.onrender.com/api/orders', payload).subscribe({
      next: (respuesta: any) => {
        this.cartService.limpiarCarrito();

        if (respuesta.paymentUrl && typeof respuesta.paymentUrl === 'string' && respuesta.paymentUrl.startsWith('http')) {
          window.location.href = respuesta.paymentUrl;
        } else {
          this.notificacion.mostrarExito(
            '¡Pago realizado con éxito!',
            'Tu pedido ha sido registrado correctamente. Redirigiendo a tus pedidos...',
            2500
          );
          setTimeout(() => {
            this.router.navigate(['/orders']);
          }, 1200);
        }
      },
      error: (err) => {
        console.error('Error al procesar la orden:', err);
        this.notificacion.mostrarError(
          'No se pudo procesar el pedido',
          err.error?.message || 'Ocurrió un error al procesar tu pago. Por favor intenta de nuevo.'
        );
      }
    });
  }
}