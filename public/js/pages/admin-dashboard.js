/**
 * Dashboard Administrativo - Scripts de Seguridad
 * Extraído de views/admin/dashboard.ejs para prevenir inyección de código
 */

// Variables globales
let elementosSeleccionados = [];
let areaActual = '';

// =======================
// FUNCIONES DE FILTROS DE INVENTARIO
// =======================

(function(){
  function renderRows(tbody, data) {
    if(!data || data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-muted">No hay registros.</td></tr>';
      return;
    }
    tbody.innerHTML = data.map(item => `
      <tr>
        <td>${item.numero_inventario}</td>
        <td>${item.tipo}</td>
        <td>${item.marca}</td>
        <td>${item.modelo}</td>
        <td>${item.serial}</td>
        <td>${item.cantidad}</td>
      </tr>`).join('');
  }

  document.querySelectorAll(".filtros-inventario").forEach(form => {
    const tablaId = form.dataset.tabla;
    const area = form.dataset.area;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const params = new URLSearchParams(new FormData(form));
      if(area) params.set('area', area);

      const res = await fetch(`/inventario?${params.toString()}`, { credentials: 'same-origin' });
      if(res.status === 403){
        alert('No tienes permisos para ver esta información.');
        return;
      }
      if(!res.ok){
        console.error('Error al obtener inventario', res.status);
        alert('Error al obtener datos.');
        return;
      }
      const data = await res.json();
      const tbody = document.querySelector(`#${tablaId} tbody`);
      if(tbody) renderRows(tbody, data);
    });

    const btnReset = form.querySelector('.btn-reset');
    if(btnReset){
      btnReset.addEventListener('click', async () => {
        form.reset();
        const params = new URLSearchParams();
        if(area) params.set('area', area);
        const res = await fetch(`/inventario?${params.toString()}`, { credentials: 'same-origin' });
        if(res.ok){
          const data = await res.json();
          const tbody = document.querySelector(`#${tablaId} tbody`);
          if(tbody) renderRows(tbody, data);
        }
      });
    }
  });
})();

// =======================
// FUNCIONES DE ETIQUETAS
// =======================

function mostrarModalEtiquetas(area) {
  areaActual = area;
  elementosSeleccionados = [];
  
  // Obtener datos de la tabla actual
  const tabla = document.querySelector(`#tabla${area.charAt(0).toUpperCase() + area.slice(1)}`);
  if (!tabla) {
    alert('No hay datos disponibles en esta sección');
    return;
  }
  
  const filas = tabla.querySelectorAll('tbody tr');
  const listaElementos = document.getElementById('listaElementos');
  
  if (filas.length === 0) {
    listaElementos.innerHTML = '<p class="text-muted">No hay elementos disponibles para imprimir.</p>';
  } else {
    listaElementos.innerHTML = '';
    filas.forEach((fila, index) => {
      const celdas = fila.querySelectorAll('td');
      if (celdas.length >= 6) {
        const numeroInventario = celdas[0].textContent.trim();
        const tipo = celdas[1].textContent.trim();
        const marca = celdas[2].textContent.trim();
        const modelo = celdas[3].textContent.trim();
        const serial = celdas[4].textContent.trim();
        
        const elementoDiv = document.createElement('div');
        elementoDiv.className = 'form-check mb-2';
        elementoDiv.innerHTML = `
          <input class="form-check-input elemento-checkbox" type="checkbox" value="${numeroInventario}" id="elemento_${index}" data-serial="${serial}" data-tipo="${tipo}" data-marca="${marca}" data-modelo="${modelo}">
          <label class="form-check-label" for="elemento_${index}">
            <strong>${numeroInventario}</strong> - ${tipo} ${marca} ${modelo}
            ${serial ? `<br><small class="text-muted">Serial: ${serial}</small>` : ''}
          </label>
        `;
        listaElementos.appendChild(elementoDiv);
      }
    });
  }
  
  // Configurar "Seleccionar todos"
  const selectAll = document.getElementById('selectAll');
  selectAll.onchange = function() {
    const checkboxes = document.querySelectorAll('.elemento-checkbox');
    checkboxes.forEach(cb => cb.checked = this.checked);
  };
  
  // Mostrar modal
  const modal = new bootstrap.Modal(document.getElementById('modalEtiquetas'));
  modal.show();
}

async function imprimirEtiquetas(event) {
  const checkboxes = document.querySelectorAll('.elemento-checkbox:checked');
  const tamano = document.getElementById('tamanoEtiqueta').value;
  
  if (checkboxes.length === 0) {
    alert('Por favor seleccione al menos un elemento para imprimir.');
    return;
  }
  
  const elementos = Array.from(checkboxes).map(cb => {
    const numeroInventario = cb.value.trim();
    const serial = cb.getAttribute('data-serial') || '';
    const tipo = cb.getAttribute('data-tipo') || '';
    const marca = cb.getAttribute('data-marca') || '';
    const modelo = cb.getAttribute('data-modelo') || '';
    
    return { 
      numero: numeroInventario, 
      serial: serial, 
      tipo: tipo, 
      marca: marca, 
      modelo: modelo 
    };
  });
  
  const btnImprimir = event?.target;
  const textoOriginal = btnImprimir ? btnImprimir.textContent : '';
  if (btnImprimir) {
    btnImprimir.textContent = '⏳ Generando...';
    btnImprimir.disabled = true;
  }
  
  try {
    const ventanaImpresion = window.open('', '_blank', 'width=800,height=600');
    if (!ventanaImpresion) {
      alert('Por favor permite ventanas emergentes para esta funcionalidad.');
      return;
    }
    
    ventanaImpresion.document.write(`
      <!DOCTYPE html>
      <html><head><title>Generando etiquetas...</title>
      <style>body { font-family: Arial; padding: 50px; text-align: center; }</style>
      </head><body><h2>Generando etiquetas...</h2></body></html>
    `);
    const contenido = await generarContenidoEtiquetas(elementos, tamano);
    ventanaImpresion.document.open();
    ventanaImpresion.document.write(contenido);
    ventanaImpresion.document.close();
    
    setTimeout(() => {
      ventanaImpresion.focus();
      ventanaImpresion.print();
    }, 500);
    
  } catch (error) {
    console.error('Error al generar etiquetas:', error);
    alert('Error al generar las etiquetas. Intente de nuevo.');
  } finally {
    if (btnImprimir) {
      btnImprimir.textContent = textoOriginal;
      btnImprimir.disabled = false;
    }
  }
}

// Función para crear el contenido del QR optimizado para escaneo
function crearContenidoQR(elemento) {
  // Versión optimizada: formato más simple y compacto
  const contenidoQR = `${elemento.numero}|${elemento.serial || 'N/A'}|${elemento.tipo}|${elemento.marca}|${elemento.modelo}`;
  
  return contenidoQR;
}

// Función para crear el contenido del QR completo (JSON) - opcional
function crearContenidoQRCompleto(elemento) {
  const datos = {
    numero_inventario: elemento.numero,
    serial: elemento.serial || 'N/A',
    tipo: elemento.tipo,
    marca: elemento.marca,
    modelo: elemento.modelo,
    fecha_generacion: new Date().toISOString().split('T')[0]
  };
  
  const contenidoQR = JSON.stringify(datos, null, 0);
  
  return contenidoQR;
}

async function generarQRComoDataURL(texto, tamanoQR = 120) {
  return new Promise((resolve, reject) => {
    try {
      const tempDiv = document.createElement("div");
      document.body.appendChild(tempDiv);
      
      // Configuración optimizada para mejor escaneo
      const qrcode = new QRCode(tempDiv, {
        text: texto,
        width: tamanoQR,
        height: tamanoQR,
        margin: 2, // Margen para mejor escaneo
        colorDark: "#000000",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M // Corrección de errores media
      });

      setTimeout(() => {
        const img = tempDiv.querySelector("img");
        if (img && img.src) {
          resolve(img.src);
        } else {
          const canvas = tempDiv.querySelector("canvas");
          if (canvas) {
            resolve(canvas.toDataURL("image/png"));
          } else {
            reject("No se pudo generar el QR");
          }
        }
        tempDiv.remove();
      }, 400);
    } catch (err) {
      reject(err);
    }
  });
}

async function generarContenidoEtiquetas(elementos, tamano) {
  // Definir dimensiones según el tamaño seleccionado
  const dimensiones = {
    small: { width: '50mm', height: '35mm', padding: '3px 6px', fontSize: '9px', logoSize: '35px', qrSize: '40px', codigoFontSize: '18px', serialFontSize: '8px' },
    medium: { width: '70mm', height: '55mm', padding: '6px 10px', fontSize: '11px', logoSize: '55px', qrSize: '65px', codigoFontSize: '26px', serialFontSize: '10px' },
    large: { width: '100mm', height: '75mm', padding: '8px 12px', fontSize: '13px', logoSize: '75px', qrSize: '85px', codigoFontSize: '32px', serialFontSize: '12px' }
  };
  
  const dim = dimensiones[tamano] || dimensiones.medium; // fallback a medium si no se encuentra
  
  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Etiquetas de Inventario - ${tamano}</title>
      <style>
        @page { margin: 10mm; size: A4; }
        body { font-family: Arial, sans-serif; margin: 0; padding: 0px; background: white; }
        .etiqueta-container { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-start; }
        .etiqueta { 
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          align-items: stretch;
          background: white;
          border: 1px dashed #333;
          border-radius: 12px;
          padding: ${dim.padding};
          width: ${dim.width};
          height: ${dim.height};
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          page-break-inside: avoid;
        }
        .fila-superior {
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 2px;
        }
        .logo-empresa {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          width: 28%;
        }
        .logo-empresa img {
          width: ${dim.logoSize};
          height: ${dim.logoSize};
          margin-bottom: 4px;
        }
        .logo-empresa span {
          font-size: ${parseInt(dim.fontSize) - 3}px;
          font-weight: bold;
          line-height: 1.0;
        }
        .codigo-contenedor {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          flex: 1;
          text-align: center;
        }
        @font-face {
          font-family: 'Libre Barcode 39';
            src: url('/fonts/LibreBarcode39-Regular.ttf') format('truetype');
        }
        .codigo-barras {
         font-family: 'Libre Barcode 39', monospace;
         font-size: ${dim.codigoFontSize};
        letter-spacing: 2px;
        }
        .numero-inventario {
          font-weight: bold;
          font-size: ${dim.fontSize};
          margin-top: -6px;
        }
        .qr-container {
          width: ${dim.qrSize};
          height: ${dim.qrSize};
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .qr-container img {
          width: 100%;
          height: auto;
          object-fit: contain;
        }
        .info-inventario {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          font-size: ${dim.fontSize};
          margin-top: 2px;
          line-height: 1.2;
          flex: 1;
        }
        .serial-info {
          font-size: ${dim.serialFontSize};
          color: #666;
          margin-top: 2px;
          line-height: 1.1;
          word-break: break-all;
        }
        @media print {
          body { background: white; }
          .etiqueta { box-shadow: none; }
        }
      </style>
    </head>
    <body>
      <div class="etiqueta-container">
  `;

  for (const elemento of elementos) {
    const tamanoQR = parseInt(dim.qrSize); // Convertir de "90px" a 90
    const formatoQR = document.getElementById('formatoQR').value;
    const contenidoQR = formatoQR === 'completo' ? 
      crearContenidoQRCompleto(elemento) : 
      crearContenidoQR(elemento);
    const qrDataURL = await generarQRComoDataURL(contenidoQR, tamanoQR); 
    html += `
      <div class="etiqueta">
        <div class="fila-superior">
          <div class="logo-empresa">
            <img src="/img/logo2.png" alt="logo">
            <span>DAASA<br>S.A.S</span>
          </div>
          <div class="codigo-contenedor">
            <div class="codigo-barras">*${elemento.numero}*</div>
            <div class="numero-inventario">${elemento.numero}</div>
          </div>
          <div class="qr-container">
            <img src="${qrDataURL}" alt="QR">
          </div>
        </div>
        <div class="info-inventario">
          <div>${elemento.tipo}</div>
          <div>${elemento.marca}</div>
          <div>${elemento.modelo}</div>
          ${elemento.serial ? `<div class="serial-info">Serial: ${elemento.serial}</div>` : ''}
        </div>
      </div>`;
  }

  html += `</div></body></html>`;
  return html;
}

// Función para mostrar vista previa del tamaño seleccionado
function mostrarVistaPreviaTamaño() {
  const select = document.getElementById('tamanoEtiqueta');
  const vistaPrevia = document.getElementById('vistaPreviaTamaño');
  const tamanos = {
    small: '50x35mm - Tamaño pequeño',
    medium: '70x55mm - Tamaño mediano',
    large: '100x75mm - Tamaño grande'
  };
  vistaPrevia.textContent = `Vista previa: ${tamanos[select.value]}`;
}

// Función de utilidad para decodificar información del QR
function decodificarQR(contenidoQR) {
  try {
    // Intentar decodificar como formato optimizado primero
    if (contenidoQR.includes('|')) {
      const partes = contenidoQR.split('|');
      const datos = {
        numero_inventario: partes[0] || '',
        serial: partes[1] || '',
        tipo: partes[2] || '',
        marca: partes[3] || '',
        modelo: partes[4] || ''
      };
      return datos;
    }
    
    // Si no es formato optimizado, intentar como JSON
    const datos = JSON.parse(contenidoQR);
    return datos;
  } catch (error) {
    console.error("❌ Error decodificando QR:", error);
    return null;
  }
}

// =======================
// FUNCIONES DE ALERTAS
// =======================

// Capturar el parámetro ?msg= del query string
document.addEventListener('DOMContentLoaded', function() {
  const urlParams = new URLSearchParams(window.location.search);
  const msg = urlParams.get("msg");

  if (msg) {
    Swal.fire({
      icon: "success",
      title: "Traspaso realizado",
      text: msg,
      confirmButtonText: "OK"
    }).then(() => {
      // limpiar el query string para que no vuelva a salir al refrescar
      const url = new URL(window.location.href);
      url.searchParams.delete("msg");
      window.history.replaceState({}, document.title, url.toString());
    });
  }
});

// =======================
// HACER FUNCIONES GLOBALES
// =======================
window.mostrarModalEtiquetas = mostrarModalEtiquetas;
window.imprimirEtiquetas = imprimirEtiquetas;
window.mostrarVistaPreviaTamaño = mostrarVistaPreviaTamaño;
window.crearContenidoQR = crearContenidoQR;
window.crearContenidoQRCompleto = crearContenidoQRCompleto;
window.decodificarQR = decodificarQR;

// =======================
// FUNCIONES DE ACTAS MENSUALES
// =======================
let comisionActasActual = null;
let nombreComisionActasActual = '';

function escaparHtml(valor) {
  if (valor === null || valor === undefined) return '';
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderActasComision(actas) {
  const tbody = document.getElementById('actasComisionTbody');
  if (!tbody) return;

  if (!Array.isArray(actas) || actas.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No hay actas para los criterios seleccionados.</td></tr>';
    return;
  }

  tbody.innerHTML = actas.map(acta => `
    <tr>
      <td>${escaparHtml(acta.periodo)}</td>
      <td>${escaparHtml(acta.cargado_por || 'N/A')}</td>
      <td>${new Date(acta.created_at).toLocaleString()}</td>
      <td>
        <a href="/descargas/pdf/acta/${escaparHtml(acta.id)}" class="btn btn-sm btn-outline-primary" target="_blank" rel="noopener noreferrer">
          <i class="fas fa-eye me-1"></i>Ver PDF
        </a>
      </td>
    </tr>
  `).join('');
}

async function cargarActasComision(comisionId, periodo = '') {
  const tbody = document.getElementById('actasComisionTbody');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Cargando actas...</td></tr>';
  }

  const params = new URLSearchParams({ comisionId: String(comisionId) });
  if (periodo) {
    params.set('periodo', periodo);
  }

  try {
    const response = await fetch(`/admin/api/actas-revista?${params.toString()}`, {
      credentials: 'same-origin'
    });

    if (!response.ok) {
      throw new Error('Error consultando actas');
    }

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.message || 'Error consultando actas');
    }

    renderActasComision(data.actas);
  } catch (error) {
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center text-danger">No fue posible cargar las actas.</td></tr>';
    }
  }
}

function abrirModalActas(comisionId, nombreComision) {
  comisionActasActual = comisionId;
  nombreComisionActasActual = nombreComision || 'Comisión';

  const titulo = document.getElementById('modalActasComisionLabel');
  if (titulo) {
    titulo.textContent = `Actas de revista - ${nombreComisionActasActual}`;
  }

  const filtroPeriodo = document.getElementById('filtroPeriodoActas');
  if (filtroPeriodo) {
    filtroPeriodo.value = '';
  }

  cargarActasComision(comisionActasActual);

  const modalElement = document.getElementById('modalActasComision');
  if (modalElement && typeof bootstrap !== 'undefined') {
    const modal = new bootstrap.Modal(modalElement);
    modal.show();
  }
}

function filtrarActasComision() {
  if (!comisionActasActual) return;
  const filtroPeriodo = document.getElementById('filtroPeriodoActas');
  const periodo = filtroPeriodo ? filtroPeriodo.value : '';
  cargarActasComision(comisionActasActual, periodo);
}

function limpiarFiltroActasComision() {
  if (!comisionActasActual) return;
  const filtroPeriodo = document.getElementById('filtroPeriodoActas');
  if (filtroPeriodo) {
    filtroPeriodo.value = '';
  }
  cargarActasComision(comisionActasActual);
}

window.abrirModalActas = abrirModalActas;
window.filtrarActasComision = filtrarActasComision;
window.limpiarFiltroActasComision = limpiarFiltroActasComision;

function filtrarActasConsolidadas() {
  const filtroComision = document.getElementById('filtroActasComisionConsolidado');
  const filtroPeriodo = document.getElementById('filtroActasPeriodoConsolidado');
  const tbody = document.getElementById('tablaActasConsolidadaBody');
  if (!tbody) return;

  const comisionSeleccionada = filtroComision ? filtroComision.value : '';
  const periodoSeleccionado = filtroPeriodo ? filtroPeriodo.value : '';
  const rows = Array.from(tbody.querySelectorAll('tr[data-comision-id]'));

  let visibles = 0;
  rows.forEach((row) => {
    const rowComision = row.getAttribute('data-comision-id') || '';
    const rowPeriodo = row.getAttribute('data-periodo') || '';
    const matchComision = !comisionSeleccionada || rowComision === comisionSeleccionada;
    const matchPeriodo = !periodoSeleccionado || rowPeriodo === periodoSeleccionado;
    const mostrar = matchComision && matchPeriodo;
    row.style.display = mostrar ? '' : 'none';
    if (mostrar) visibles += 1;
  });

  const rowNoData = document.getElementById('filaSinActasConsolidado');
  if (rowNoData) {
    rowNoData.style.display = visibles === 0 ? '' : 'none';
  } else if (visibles === 0) {
    tbody.insertAdjacentHTML(
      'beforeend',
      '<tr id="filaSinActasConsolidado"><td colspan="5" class="text-center text-muted">No hay actas para los filtros seleccionados.</td></tr>'
    );
  }
}

function limpiarActasConsolidadas() {
  const filtroComision = document.getElementById('filtroActasComisionConsolidado');
  const filtroPeriodo = document.getElementById('filtroActasPeriodoConsolidado');
  if (filtroComision) filtroComision.value = '';
  if (filtroPeriodo) filtroPeriodo.value = '';

  const tbody = document.getElementById('tablaActasConsolidadaBody');
  if (!tbody) return;

  const rows = Array.from(tbody.querySelectorAll('tr[data-comision-id]'));
  rows.forEach((row) => {
    row.style.display = '';
  });

  const rowNoData = document.getElementById('filaSinActasConsolidado');
  if (rowNoData && rows.length > 0) {
    rowNoData.style.display = 'none';
  }
}

function exportarActasConsolidadas() {
  const filtroComision = document.getElementById('filtroActasComisionConsolidado');
  const filtroPeriodo = document.getElementById('filtroActasPeriodoConsolidado');
  const params = new URLSearchParams();

  if (filtroComision && filtroComision.value) {
    params.set('comisionId', filtroComision.value);
  }
  if (filtroPeriodo && filtroPeriodo.value) {
    params.set('periodo', filtroPeriodo.value);
  }

  const url = params.toString()
    ? `/admin/actas-revista/export?${params.toString()}`
    : '/admin/actas-revista/export';
  window.location.href = url;
}

window.filtrarActasConsolidadas = filtrarActasConsolidadas;
window.limpiarActasConsolidadas = limpiarActasConsolidadas;
window.exportarActasConsolidadas = exportarActasConsolidadas;
