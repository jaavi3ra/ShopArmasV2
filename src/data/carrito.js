function idEstable(producto) {
  const id = producto.idProducto;
  if (typeof id !== "number" && !(typeof id === "string" && /^\d+$/.test(id))) return null;
  const numero = Number(id);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}

export function claveCarrito(producto) {
  const id = idEstable(producto);
  return id === null ? "legado:" + producto.id : "producto:" + id;
}

export function normalizarCarrito(lineas) {
  if (!Array.isArray(lineas)) return [];
  const normalizadas = new Map();
  for (const linea of lineas) {
    if (!linea || typeof linea !== "object") continue;
    const id = idEstable(linea);
    const clave = claveCarrito(linea);
    const anterior = normalizadas.get(clave);
    normalizadas.set(clave, {
      ...anterior,
      ...linea,
      ...(id !== null && { idProducto: id }),
      quantity: (anterior?.quantity ?? 0) + (Number(linea.quantity) || 0),
    });
  }
  return [...normalizadas.values()];
}

export function agregarProductoAlCarrito(carrito, producto) {
  return normalizarCarrito([...carrito, { ...producto, quantity: 1 }]);
}

export function cargarCarrito() {
  try {
    return normalizarCarrito(JSON.parse(localStorage.getItem("carrito")));
  } catch {
    return [];
  }
}
