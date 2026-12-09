import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { ProductService, Product } from '../../../core/service/product.service';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ReporteProducto {
  id: string;
  nombre: string;
  categoria: string;
  precioActual: number;
  unidadesVendidas: number;
  ingresosGenerados: number;
  porcentajeVentas: number;
  stockRestante: number;
  porcentajeStock: number;
}

export interface ReporteCategoria {
  categoria: string;
  unidades: number;
  ingresos: number;
  porcentaje: number;
}

export interface PedidoEnvio {
  id: string;
  fecha: string;
  status: string;
  total: number;
  clienteNombre: string;
  clienteEmail: string;
  clienteTelefono: string;
  calle: string;
  colonia: string;
  ciudad: string;
  estado: string;
  codigoPostal: string;
  tieneDireccion: boolean;
  resumenProductos: string;
  itemsLista: { nombre: string; cantidad: number }[];
}

export interface MesCalendarioItem {
  valor: number;
  nombre: string;
  corto: string;
  conteoPendientes: number;
}

type PeriodoFiltro = 'semanal' | 'quincenal' | 'mensual' | 'anual' | 'todo' | 'personalizado';
type VistaActiva = 'ventas' | 'envios';

@Component({
  selector: 'app-admin-reportes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-reportes.component.html',
  styleUrl: './admin-reportes.component.css'
})
export class AdminReportesComponent implements OnInit {
  private http = inject(HttpClient);
  private productService = inject(ProductService);
  private route = inject(ActivatedRoute);

  private readonly ORDERS_URL = 'https://teya-d5iz.onrender.com/api/orders';

  vistaActiva: VistaActiva = 'ventas';

  ordenes: any[] = [];
  productos: Product[] = [];

  cargando: boolean = false;
  mensajeError: string = '';
  mensajeExito: string = '';

  // Filtros para la vista de Reportes de Ventas
  periodoSeleccionado: PeriodoFiltro = 'mensual';
  fechaInicio: string = '';
  fechaFin: string = '';

  // Selector tipo calendario profesional para Pedidos y Envíos (-1 = Todo el año)
  mesEnvioSeleccionado: number = new Date().getMonth();
  anioEnvioSeleccionado: number = new Date().getFullYear();
  selectorMesAbierto: boolean = false;

  readonly mesesBase = [
    { valor: 0, nombre: 'Enero', corto: 'ENE' },
    { valor: 1, nombre: 'Febrero', corto: 'FEB' },
    { valor: 2, nombre: 'Marzo', corto: 'MAR' },
    { valor: 3, nombre: 'Abril', corto: 'ABR' },
    { valor: 4, nombre: 'Mayo', corto: 'MAY' },
    { valor: 5, nombre: 'Junio', corto: 'JUN' },
    { valor: 6, nombre: 'Julio', corto: 'JUL' },
    { valor: 7, nombre: 'Agosto', corto: 'AGO' },
    { valor: 8, nombre: 'Septiembre', corto: 'SEP' },
    { valor: 9, nombre: 'Octubre', corto: 'OCT' },
    { valor: 10, nombre: 'Noviembre', corto: 'NOV' },
    { valor: 11, nombre: 'Diciembre', corto: 'DIC' }
  ];

  mesesCalendario: MesCalendarioItem[] = [];
  totalPendientesAnio: number = 0;

  // KPIs calculados
  totalIngresos: number = 0;
  totalPedidosPagados: number = 0;
  totalUnidadesVendidas: number = 0;
  ticketPromedio: number = 0;

  productoMasComprado: ReporteProducto | null = null;
  productoMenosComprado: ReporteProducto | null = null;

  reporteProductos: ReporteProducto[] = [];
  reporteCategorias: ReporteCategoria[] = [];
  pedidosPorEntregar: PedidoEnvio[] = [];
  maxUnidadesProducto: number = 1;

  private readonly ESTADOS_VALIDOS = [
    'PENDING',
    'PAID',
    'COMPLETED',
    'SHIPPED',
    'DELIVERED',
    'ENVIADO',
    'ENTREGADO',
    'PROCESANDO',
    'PENDIENTE',
    'PENDIENTE DE ENVÍO'
  ];

  private readonly ESTADOS_ENTREGADOS = [
    'DELIVERED',
    'ENTREGADO'
  ];

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.vistaActiva = params['vista'] === 'envios' ? 'envios' : 'ventas';
      this.selectorMesAbierto = false;
    });

    this.establecerFechasPorPeriodo('mensual');
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando = true;
    this.mensajeError = '';

    this.productService.getProductos().subscribe({
      next: (prods) => {
        this.productos = prods || [];

        this.http.get<any[]>(this.ORDERS_URL).subscribe({
          next: (orders) => {
            this.ordenes = orders || [];
            this.procesarReporte();
            this.procesarPedidosEnvio();
            this.cargando = false;
          },
          error: (err) => {
            console.error(err);
            this.cargando = false;
            this.mensajeError = 'No se pudieron cargar las órdenes de compra.';
          }
        });
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this.mensajeError = 'No se pudo cargar el catálogo de productos.';
      }
    });
  }

  // ==========================================
  // SELECTOR EJECUTIVO DE MESES PARA ENVÍOS
  // ==========================================
  toggleSelectorMes(): void {
    this.selectorMesAbierto = !this.selectorMesAbierto;
  }

  seleccionarMesEnvio(mes: number): void {
    this.mesEnvioSeleccionado = mes;
    this.selectorMesAbierto = false;
    this.procesarPedidosEnvio();
  }

  cambiarAnioDelta(delta: number): void {
    this.anioEnvioSeleccionado += delta;
    this.procesarPedidosEnvio();
  }

  navegarMesDelta(delta: number): void {
    if (this.mesEnvioSeleccionado === -1) {
      this.mesEnvioSeleccionado = new Date().getMonth();
    } else {
      let nuevoMes = this.mesEnvioSeleccionado + delta;
      if (nuevoMes < 0) {
        nuevoMes = 11;
        this.anioEnvioSeleccionado -= 1;
      } else if (nuevoMes > 11) {
        nuevoMes = 0;
        this.anioEnvioSeleccionado += 1;
      }
      this.mesEnvioSeleccionado = nuevoMes;
    }
    this.procesarPedidosEnvio();
  }

  procesarPedidosEnvio(): void {
    const anioFiltro = Number(this.anioEnvioSeleccionado);
    const mesFiltro = Number(this.mesEnvioSeleccionado);

    // 1. Calcular conteos por mes para todo el año seleccionado (para los badges del calendario)
    const pendientesAnio = this.ordenes.filter((ord) => {
      const estado = (ord.status || '').toUpperCase().trim();
      if (!this.ESTADOS_VALIDOS.includes(estado)) return false;
      if (this.ESTADOS_ENTREGADOS.includes(estado)) return false;
      const fechaOrden = new Date(ord.createdAt);
      return !isNaN(fechaOrden.getTime()) && fechaOrden.getFullYear() === anioFiltro;
    });

    this.totalPendientesAnio = pendientesAnio.length;

    this.mesesCalendario = this.mesesBase.map((m) => ({
      ...m,
      conteoPendientes: pendientesAnio.filter(
        (ord) => new Date(ord.createdAt).getMonth() === m.valor
      ).length
    }));

    // 2. Filtrar los pedidos visibles según el mes activo
    this.pedidosPorEntregar = pendientesAnio
      .filter((ord) => mesFiltro === -1 || new Date(ord.createdAt).getMonth() === mesFiltro)
      .map((ord) => {
        const u = ord.user || {};
        const direcciones: any[] = Array.isArray(u.direcciones) ? u.direcciones : [];
        const dir =
          direcciones.find((d: any) => d.esPrincipal) ||
          direcciones[direcciones.length - 1] ||
          null;

        const items = Array.isArray(ord.items) ? ord.items : [];
        const itemsLista: { nombre: string; cantidad: number }[] = items.map((it: any) => ({
          nombre: it.product?.nombre || 'Producto',
          cantidad: Number(it.quantity || 1)
        }));

        return {
          id: ord.id,
          fecha: ord.createdAt,
          status: (ord.status || 'PAID').toUpperCase(),
          total: Number(ord.total || 0),
          clienteNombre: [u.name, u.apellidos].filter(Boolean).join(' ') || 'Cliente',
          clienteEmail: u.email || '',
          clienteTelefono: u.telefono || 'Sin teléfono registrado',
          calle: dir?.calle || '',
          colonia: dir?.colonia || '',
          ciudad: dir?.ciudad || '',
          estado: dir?.estado || '',
          codigoPostal: dir?.codigoPostal || '',
          tieneDireccion: !!dir,
          resumenProductos: itemsLista.map((item) => `${item.cantidad}x ${item.nombre}`).join(', '),
          itemsLista
        };
      })
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }

  get etiquetaMesActivo(): string {
    if (Number(this.mesEnvioSeleccionado) === -1) {
      return `Todo el año ${this.anioEnvioSeleccionado}`;
    }
    const encontrado = this.mesesBase.find((m) => m.valor === Number(this.mesEnvioSeleccionado));
    return `${encontrado ? encontrado.nombre : ''} ${this.anioEnvioSeleccionado}`;
  }

  // ==========================================
  // FILTRO POR PERIODO PARA REPORTES DE VENTAS
  // ==========================================
  seleccionarPeriodo(periodo: PeriodoFiltro): void {
    this.periodoSeleccionado = periodo;
    if (periodo !== 'personalizado') {
      this.establecerFechasPorPeriodo(periodo);
    }
    this.procesarReporte();
  }

  private establecerFechasPorPeriodo(periodo: PeriodoFiltro): void {
    const hoy = new Date();
    const finStr = this.formatearFechaInput(hoy);
    const inicio = new Date(hoy);

    switch (periodo) {
      case 'semanal':
        inicio.setDate(hoy.getDate() - 7);
        break;
      case 'quincenal':
        inicio.setDate(hoy.getDate() - 15);
        break;
      case 'mensual':
        inicio.setDate(hoy.getDate() - 30);
        break;
      case 'anual':
        inicio.setFullYear(hoy.getFullYear() - 1);
        break;
      case 'todo':
        this.fechaInicio = '';
        this.fechaFin = '';
        return;
    }

    this.fechaInicio = this.formatearFechaInput(inicio);
    this.fechaFin = finStr;
  }

  private formatearFechaInput(fecha: Date): string {
    const year = fecha.getFullYear();
    const month = String(fecha.getMonth() + 1).padStart(2, '0');
    const day = String(fecha.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  aplicarRangoPersonalizado(): void {
    this.periodoSeleccionado = 'personalizado';
    this.procesarReporte();
  }

  procesarReporte(): void {
    const ordenesPagadas = this.ordenes.filter((orden) => {
      const estado = (orden.status || '').toUpperCase().trim();
      if (!this.ESTADOS_VALIDOS.includes(estado)) {
        return false;
      }

      if (this.periodoSeleccionado === 'todo') {
        return true;
      }

      const fechaOrden = new Date(orden.createdAt);

      if (this.fechaInicio) {
        const inicio = new Date(`${this.fechaInicio}T00:00:00`);
        if (fechaOrden < inicio) return false;
      }

      if (this.fechaFin) {
        const fin = new Date(`${this.fechaFin}T23:59:59`);
        fin.setDate(fin.getDate() + 1);
        if (fechaOrden > fin) return false;
      }

      return true;
    });

    this.totalPedidosPagados = ordenesPagadas.length;
    this.totalIngresos = ordenesPagadas.reduce(
      (acc, ord) => acc + Number(ord.total || 0),
      0
    );

    const mapaProductos = new Map<string, ReporteProducto>();

    for (const prod of this.productos) {
      const stockInicial =
        (prod as any).stockInicial && (prod as any).stockInicial > 0
          ? (prod as any).stockInicial
          : prod.stock;
      const pctStock =
        stockInicial > 0
          ? Math.min(100, Math.max(0, Math.round((prod.stock / stockInicial) * 100)))
          : 0;

      mapaProductos.set(prod.id, {
        id: prod.id,
        nombre: prod.nombre,
        categoria: prod.categoria || 'Sin categoría',
        precioActual: Number(prod.precio || 0),
        unidadesVendidas: 0,
        ingresosGenerados: 0,
        porcentajeVentas: 0,
        stockRestante: prod.stock,
        porcentajeStock: pctStock
      });
    }

    let unidadesTotales = 0;

    for (const orden of ordenesPagadas) {
      const items = orden.items || [];
      for (const item of items) {
        const cant = Number(item.quantity || 0);
        const subtotal = Number(item.price || 0) * cant;
        unidadesTotales += cant;

        const existente = mapaProductos.get(item.productId);
        if (existente) {
          existente.unidadesVendidas += cant;
          existente.ingresosGenerados += subtotal;
        } else if (item.product) {
          mapaProductos.set(item.productId, {
            id: item.productId,
            nombre: item.product.nombre || 'Producto eliminado',
            categoria: item.product.categoria || 'General',
            precioActual: Number(item.price || 0),
            unidadesVendidas: cant,
            ingresosGenerados: subtotal,
            porcentajeVentas: 0,
            stockRestante: item.product.stock ?? 0,
            porcentajeStock: 0
          });
        }
      }
    }

    this.totalUnidadesVendidas = unidadesTotales;
    this.ticketPromedio =
      this.totalPedidosPagados > 0
        ? this.totalIngresos / this.totalPedidosPagados
        : 0;

    const listaProductos = Array.from(mapaProductos.values()).sort(
      (a, b) => b.unidadesVendidas - a.unidadesVendidas || b.ingresosGenerados - a.ingresosGenerados
    );

    for (const p of listaProductos) {
      p.porcentajeVentas =
        unidadesTotales > 0
          ? Number(((p.unidadesVendidas / unidadesTotales) * 100).toFixed(1))
          : 0;
    }

    this.reporteProductos = listaProductos;
    this.maxUnidadesProducto =
      listaProductos.length > 0 && listaProductos[0].unidadesVendidas > 0
        ? listaProductos[0].unidadesVendidas
        : 1;

    this.productoMasComprado =
      listaProductos.length > 0 && listaProductos[0].unidadesVendidas > 0
        ? listaProductos[0]
        : null;

    this.productoMenosComprado =
      listaProductos.length > 0
        ? listaProductos[listaProductos.length - 1]
        : null;

    const mapaCategorias = new Map<string, { unidades: number; ingresos: number }>();

    for (const p of listaProductos) {
      const actual = mapaCategorias.get(p.categoria) || { unidades: 0, ingresos: 0 };
      actual.unidades += p.unidadesVendidas;
      actual.ingresos += p.ingresosGenerados;
      mapaCategorias.set(p.categoria, actual);
    }

    this.reporteCategorias = Array.from(mapaCategorias.entries())
      .map(([categoria, datos]) => ({
        categoria,
        unidades: datos.unidades,
        ingresos: datos.ingresos,
        porcentaje:
          unidadesTotales > 0
            ? Number(((datos.unidades / unidadesTotales) * 100).toFixed(1))
            : 0
      }))
      .sort((a, b) => b.unidades - a.unidades);
  }

  get etiquetaPeriodo(): string {
    switch (this.periodoSeleccionado) {
      case 'semanal':
        return `Semanal (${this.fechaInicio} al ${this.fechaFin})`;
      case 'quincenal':
        return `Quincenal (${this.fechaInicio} al ${this.fechaFin})`;
      case 'mensual':
        return `Mensual (${this.fechaInicio} al ${this.fechaFin})`;
      case 'anual':
        return `Anual (${this.fechaInicio} al ${this.fechaFin})`;
      case 'personalizado':
        return `Del ${this.fechaInicio || 'inicio'} al ${this.fechaFin || 'hoy'}`;
      default:
        return 'Histórico Completo';
    }
  }

  imprimirEtiquetaDireccion(pedido: PedidoEnvio): void {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const x = 18;
    const y = 20;
    const ancho = 174;
    const alto = 118;

    doc.setDrawColor(100, 116, 139);
    doc.setLineDashPattern([3, 2], 0);
    doc.setLineWidth(0.5);
    doc.rect(x, y, ancho, alto);
    doc.setLineDashPattern([], 0);

    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('RECORTAR POR LA LÍNEA PUNTEADA Y ADHERIR AL PAQUETE', x + 4, y - 3);

    doc.setFillColor(16, 185, 129);
    doc.rect(x, y, ancho, 16, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('KABNIA · ETIQUETA DE ENVÍO', x + 6, y + 10.5);

    doc.setFontSize(10);
    doc.text(`PEDIDO #${pedido.id.slice(0, 8).toUpperCase()}`, x + ancho - 6, y + 10.5, { align: 'right' });

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('REMITENTE:', x + 6, y + 24);

    doc.setFont('helvetica', 'normal');
    doc.text('Biofábrica TEYA / KABNIA · Mérida, Yucatán, México', x + 28, y + 24);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(x + 6, y + 28, x + ancho - 6, y + 28);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('DESTINATARIO (ENTREGAR A):', x + 6, y + 36);

    doc.setFontSize(15);
    doc.text(pedido.clienteNombre.toUpperCase(), x + 6, y + 45);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Teléfono de contacto: ${pedido.clienteTelefono}`, x + 6, y + 52);

    if (pedido.tieneDireccion) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(15, 23, 42);

      const lineaCalle = doc.splitTextToSize(`Dirección: ${pedido.calle}`, ancho - 12);
      doc.text(lineaCalle, x + 6, y + 61);

      const offsetCalle = (lineaCalle.length - 1) * 5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.text(`Colonia: ${pedido.colonia}`, x + 6, y + 69 + offsetCalle);
      doc.text(
        `${pedido.ciudad}, ${pedido.estado}   |   C.P. ${pedido.codigoPostal}`,
        x + 6,
        y + 76 + offsetCalle
      );
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(185, 28, 28);
      doc.text('Dirección pendiente de captura por el cliente.', x + 6, y + 63);
    }

    doc.setFillColor(248, 250, 252);
    doc.rect(x + 6, y + alto - 24, ancho - 12, 18, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.rect(x + 6, y + alto - 24, ancho - 12, 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('CONTENIDO DEL PAQUETE:', x + 10, y + alto - 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    const contenido = doc.splitTextToSize(
      `${pedido.resumenProductos}   |   Total pagado: $${pedido.total.toFixed(2)} MXN`,
      ancho - 20
    );
    doc.text(contenido, x + 10, y + alto - 11);

    const nombreLimpio = pedido.clienteNombre.replace(/\s+/g, '_');
    doc.save(`Guia_Envio_${nombreLimpio}_${pedido.id.slice(0, 6)}.pdf`);
  }

  marcarComoEntregado(pedido: PedidoEnvio): void {
    if (!confirm(`¿Confirmas que el pedido de ${pedido.clienteNombre} ya fue enviado o entregado?`)) {
      return;
    }

    this.http.patch(`${this.ORDERS_URL}/${pedido.id}/status`, { status: 'DELIVERED' }).subscribe({
      next: () => {
        this.mensajeExito = `Pedido #${pedido.id.slice(0, 8)} marcado como entregado.`;
        this.cargarDatos();
        setTimeout(() => (this.mensajeExito = ''), 4000);
      },
      error: (err) => {
        console.error(err);
        this.mensajeError = 'No se pudo actualizar el estado del pedido.';
        setTimeout(() => (this.mensajeError = ''), 4000);
      }
    });
  }

  descargarPDF(): void {
    const doc = new jsPDF();
    const fechaGeneracion = new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    doc.setFillColor(16, 185, 129);
    doc.rect(0, 0, 210, 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('KABNIA · Reporte de Ventas e Inventario', 14, 13);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Periodo: ${this.etiquetaPeriodo}   |   Generado: ${fechaGeneracion}`, 14, 21);

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Resumen Ejecutivo de Ventas Pagadas', 14, 38);

    autoTable(doc, {
      startY: 42,
      head: [['Ingresos Totales', 'Pedidos Pagados', 'Unidades Vendidas', 'Ticket Promedio']],
      body: [[
        `$${this.totalIngresos.toFixed(2)} MXN`,
        `${this.totalPedidosPagados}`,
        `${this.totalUnidadesVendidas} uds.`,
        `$${this.ticketPromedio.toFixed(2)} MXN`
      ]],
      theme: 'grid',
      headStyles: { fillColor: [248, 250, 252], textColor: [71, 85, 105], fontStyle: 'bold' },
      styles: { fontSize: 10, halign: 'center' }
    });

    const yDestacados = (doc as any).lastAutoTable.finalY + 8;
    autoTable(doc, {
      startY: yDestacados,
      head: [['Indicador', 'Producto', 'Categoría', 'Unidades Vendidas']],
      body: [
        [
          'Producto Más Comprado',
          this.productoMasComprado ? this.productoMasComprado.nombre : 'Sin ventas en el periodo',
          this.productoMasComprado ? this.productoMasComprado.categoria : '-',
          this.productoMasComprado ? `${this.productoMasComprado.unidadesVendidas} uds.` : '0 uds.'
        ],
        [
          'Producto Menos Comprado',
          this.productoMenosComprado ? this.productoMenosComprado.nombre : 'N/A',
          this.productoMenosComprado ? this.productoMenosComprado.categoria : '-',
          this.productoMenosComprado ? `${this.productoMenosComprado.unidadesVendidas} uds.` : '0 uds.'
        ]
      ],
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255] },
      styles: { fontSize: 9.5 }
    });

    const yTabla = (doc as any).lastAutoTable.finalY + 10;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Desglose de Ventas por Producto', 14, yTabla);

    const filas = this.reporteProductos.map((p, index) => [
      `${index + 1}`,
      p.nombre,
      p.categoria,
      `${p.unidadesVendidas}`,
      `${p.porcentajeVentas}%`,
      `$${p.ingresosGenerados.toFixed(2)}`,
      `${p.porcentajeStock}%`
    ]);

    autoTable(doc, {
      startY: yTabla + 4,
      head: [['#', 'Producto', 'Categoría', 'Vendidos', '% Part.', 'Ingresos', 'Stock Actual']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
      styles: { fontSize: 8.5 }
    });

    const nombreArchivo = `Reporte_Ventas_KABNIA_${this.periodoSeleccionado}_${this.formatearFechaInput(new Date())}.pdf`;
    doc.save(nombreArchivo);
  }
}