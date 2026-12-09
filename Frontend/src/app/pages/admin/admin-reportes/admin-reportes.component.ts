import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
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

type PeriodoFiltro = 'semanal' | 'quincenal' | 'mensual' | 'anual' | 'todo' | 'personalizado';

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

  private readonly ORDERS_URL = 'https://teya-d5iz.onrender.com/api/orders';

  // Datos crudos
  ordenes: any[] = [];
  productos: Product[] = [];

  // Estado UI
  cargando: boolean = false;
  mensajeError: string = '';

  // Filtros de periodo
  periodoSeleccionado: PeriodoFiltro = 'mensual';
  fechaInicio: string = '';
  fechaFin: string = '';

  // KPIs calculados
  totalIngresos: number = 0;
  totalPedidosPagados: number = 0;
  totalUnidadesVendidas: number = 0;
  ticketPromedio: number = 0;

  productoMasComprado: ReporteProducto | null = null;
  productoMenosComprado: ReporteProducto | null = null;

  // Datos procesados para gráficas y tabla
  reporteProductos: ReporteProducto[] = [];
  reporteCategorias: ReporteCategoria[] = [];
  maxUnidadesProducto: number = 1;

  // Estados que cuentan como compra pagada (aunque aún no se haya enviado)
  private readonly ESTADOS_PAGADOS = [
    'PAID',
    'COMPLETED',
    'SHIPPED',
    'DELIVERED',
    'ENVIADO',
    'ENTREGADO',
    'PROCESANDO'
  ];

  ngOnInit(): void {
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
    // 1. Filtrar órdenes pagadas (excluye PENDING y CANCELLED)
    const ordenesPagadas = this.ordenes.filter((orden) => {
      const estado = (orden.status || '').toUpperCase();
      if (!this.ESTADOS_PAGADOS.includes(estado)) {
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
        if (fechaOrden > fin) return false;
      }

      return true;
    });

    // 2. Calcular KPIs generales
    this.totalPedidosPagados = ordenesPagadas.length;
    this.totalIngresos = ordenesPagadas.reduce(
      (acc, ord) => acc + Number(ord.total || 0),
      0
    );

    // 3. Inicializar mapa con todos los productos del catálogo (para detectar también los menos comprados / 0 ventas)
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

    // 4. Acumular items de cada pedido pagado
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

    // 5. Ordenar productos de mayor a menor venta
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

    // Producto más comprado (si hay al menos 1 venta) y menos comprado
    this.productoMasComprado =
      listaProductos.length > 0 && listaProductos[0].unidadesVendidas > 0
        ? listaProductos[0]
        : null;

    this.productoMenosComprado =
      listaProductos.length > 0
        ? listaProductos[listaProductos.length - 1]
        : null;

    // 6. Agrupar ventas por Categoría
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

  descargarPDF(): void {
    const doc = new jsPDF();
    const fechaGeneracion = new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    // Encabezado corporativo KABNIA
    doc.setFillColor(16, 185, 129); // Verde #10b981 del panel admin
    doc.rect(0, 0, 210, 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('KABNIA · Reporte de Ventas e Inventario', 14, 13);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Periodo: ${this.etiquetaPeriodo}   |   Generado: ${fechaGeneracion}`, 14, 21);

    // Bloque de Resumen Ejecutivo (KPIs)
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

    // Destacados: Más comprado y Menos comprado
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

    // Tabla detallada por producto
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