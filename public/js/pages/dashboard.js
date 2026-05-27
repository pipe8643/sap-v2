/**
 * Dashboard Principal - Scripts de Seguridad
 * Extraído de views/dashboard.ejs para prevenir inyección de código
 */

document.addEventListener('DOMContentLoaded', function () {
  // 1) Asegura que exista una pestaña activa y su pane correspondiente
  var firstBtn = document.querySelector('#dashboardTabs button.nav-link');
  if (firstBtn && !document.querySelector('#dashboardTabs button.nav-link.active')) {
    firstBtn.classList.add('active');
    var firstPane = document.querySelector(firstBtn.getAttribute('data-bs-target'));
    if (firstPane) firstPane.classList.add('show', 'active');
  }

  // 2) Fallback manual si bootstrap no se cargó (no debe ocurrir si incluíste el bundle)
  document.querySelectorAll('#dashboardTabs button[data-bs-toggle="tab"]').forEach(function(btn){
    btn.addEventListener('click', function(e){
      // Si Bootstrap está presente, no interferimos: él maneja el cambio
      if (typeof bootstrap === 'undefined') {
        // Desactivar todas
        document.querySelectorAll('#dashboardTabs button.nav-link').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('show','active'));
        // Activar la seleccionada
        btn.classList.add('active');
        var pane = document.querySelector(btn.getAttribute('data-bs-target'));
        if (pane) pane.classList.add('show','active');
      }
    });
  });
});
