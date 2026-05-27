/**
 * Solicitudes - Scripts de Seguridad
 * Extraído de views/solicitudes.ejs para prevenir inyección de código
 */

document.addEventListener('DOMContentLoaded', async () => {
  const itemSelect = document.getElementById('itemSelect');

  try {
    const res = await fetch('/solicitudes/mis-items');
    const items = await res.json();

    items.forEach(item => {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.numero_inventario;
      itemSelect.appendChild(option);
    });
  } catch (err) {
    console.error('Error cargando items:', err);
  }
});
