/**
 * Adjunta el token anti-CSRF a cada envío del navegador:
 * formularios (campo oculto) y peticiones fetch/XHR (cabecera X-CSRF-Token).
 */
(function () {
  const meta = document.querySelector('meta[name="csrf-token"]');
  const token = meta ? meta.getAttribute('content') : null;
  if (!token) {
    return;
  }

  const METODOS_SEGUROS = ['GET', 'HEAD', 'OPTIONS'];

  function esMismoOrigen(url) {
    try {
      return new URL(url, window.location.href).origin === window.location.origin;
    } catch (error) {
      return false;
    }
  }

  document.addEventListener('submit', function (evento) {
    const form = evento.target;
    if (!form || form.tagName !== 'FORM') return;
    if (METODOS_SEGUROS.indexOf((form.method || 'GET').toUpperCase()) !== -1) return;
    if (form.querySelector('input[name="_csrf"]')) return;

    const campo = document.createElement('input');
    campo.type = 'hidden';
    campo.name = '_csrf';
    campo.value = token;
    form.appendChild(campo);
  }, true);

  const fetchOriginal = window.fetch;
  if (typeof fetchOriginal === 'function') {
    window.fetch = function (recurso, opciones) {
      const config = Object.assign({}, opciones);
      const metodo = (config.method || (recurso instanceof Request ? recurso.method : 'GET') || 'GET').toUpperCase();
      const url = recurso instanceof Request ? recurso.url : recurso;

      if (METODOS_SEGUROS.indexOf(metodo) === -1 && esMismoOrigen(url)) {
        const cabeceras = new Headers(config.headers || (recurso instanceof Request ? recurso.headers : undefined));
        if (!cabeceras.has('X-CSRF-Token')) {
          cabeceras.set('X-CSRF-Token', token);
        }
        config.headers = cabeceras;
      }

      return fetchOriginal.call(this, recurso, config);
    };
  }

  const openOriginal = XMLHttpRequest.prototype.open;
  const sendOriginal = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (metodo, url) {
    this.__csrfNecesario = METODOS_SEGUROS.indexOf(String(metodo || 'GET').toUpperCase()) === -1 && esMismoOrigen(url);
    return openOriginal.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function () {
    if (this.__csrfNecesario) {
      this.setRequestHeader('X-CSRF-Token', token);
    }
    return sendOriginal.apply(this, arguments);
  };
})();
