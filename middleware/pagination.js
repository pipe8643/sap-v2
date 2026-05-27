// Middleware de paginación para el sistema SAP

const paginationMiddleware = (req, res, next) => {
  // Obtener parámetros de paginación
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;

  // Validar límites permitidos
  const allowedLimits = [10, 30, 50];
  const validLimit = allowedLimits.includes(limit) ? limit : 10;

  // Agregar información de paginación al request
  req.pagination = {
    page: Math.max(1, page),
    limit: validLimit,
    offset: Math.max(0, offset),
    allowedLimits
  };

  next();
};

// Función para calcular información de paginación
const calculatePaginationInfo = (totalItems, page, limit) => {
  const totalPages = Math.ceil(totalItems / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;
  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, totalItems);

  return {
    currentPage: page,
    totalPages,
    totalItems,
    itemsPerPage: limit,
    hasNextPage,
    hasPrevPage,
    startItem,
    endItem,
    nextPage: hasNextPage ? page + 1 : null,
    prevPage: hasPrevPage ? page - 1 : null
  };
};

// Función para generar URLs de paginación
const generatePaginationUrls = (baseUrl, currentPage, totalPages, limit, extraParams = {}) => {
  const parsedUrl = new URL(baseUrl, 'http://localhost');
  const basePath = parsedUrl.pathname;
  const baseParams = new URLSearchParams(parsedUrl.search);

  Object.entries(extraParams || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      baseParams.delete(key);
      return;
    }
    baseParams.set(key, String(value));
  });

  if (limit !== 10) {
    baseParams.set('limit', String(limit));
  } else {
    baseParams.delete('limit');
  }

  const safeTotalPages = Math.max(1, totalPages || 1);
  const buildUrl = (pageNumber) => {
    const params = new URLSearchParams(baseParams);
    params.set('page', String(pageNumber));
    return `${basePath}?${params.toString()}`;
  };

  return {
    first: buildUrl(1),
    prev: currentPage > 1 ? buildUrl(currentPage - 1) : null,
    next: currentPage < safeTotalPages ? buildUrl(currentPage + 1) : null,
    last: buildUrl(safeTotalPages),
    current: buildUrl(currentPage)
  };
};

module.exports = {
  paginationMiddleware,
  calculatePaginationInfo,
  generatePaginationUrls
};
