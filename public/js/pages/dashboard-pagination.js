/**
 * Dashboard Paginación - Scripts de Seguridad
 * Extraído de views/dashboard.ejs para prevenir inyección de código
 */

function aplicarPaginacion(tablaId, paginacionId, rowsPorPagina = 10) {
  const tabla = document.getElementById(tablaId);
  if (!tabla) return;
  const filas = tabla.querySelectorAll("tbody tr");
  const totalFilas = filas.length;
  const totalPaginas = Math.ceil(totalFilas / rowsPorPagina);
  const paginacion = document.getElementById(paginacionId);

  function mostrarPagina(pagina) {
    const inicio = (pagina - 1) * rowsPorPagina;
    const fin = inicio + rowsPorPagina;

    filas.forEach((fila, index) => {
      fila.style.display = (index >= inicio && index < fin) ? "" : "none";
    });

    paginacion.innerHTML = "";
    for (let i = 1; i <= totalPaginas; i++) {
      const li = document.createElement("li");
      li.className = "page-item " + (i === pagina ? "active" : "");
      li.innerHTML = `<a class="page-link" href="#">${i}</a>`;
      li.addEventListener("click", (e) => {
        e.preventDefault();
        mostrarPagina(i);
      });
      paginacion.appendChild(li);
    }
  }
  if (totalFilas > 0) mostrarPagina(1);
}

// Aplicar paginación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
  aplicarPaginacion("tablaInventario", "paginacionInventario");
  aplicarPaginacion("tablaSolicitudes", "paginacionSolicitudes");
});
