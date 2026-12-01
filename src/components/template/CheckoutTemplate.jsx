import { Link } from "react-router-dom";
import { claveCarrito } from "../../data/carrito";
import "../../styles/pages/checkoutPage.css";

const monto = (valor) => "$" + Number(valor).toLocaleString("es-CL", { maximumFractionDigits: 2 });
const direccionTexto = (direccion) =>
  [direccion.calle + " " + direccion.numero, direccion.departamento, direccion.comuna]
    .filter(Boolean).join(", ");

function Resumen({ carrito, compra, metodo }) {
  const precios = new Map(compra?.productos.map((item) => [item.idProducto, item]));
  const lineas = carrito.map((producto) => {
    const actual = precios.get(producto.idProducto);
    const precio = actual?.precioUnitario ?? producto.price;
    return <div className="producto-checkout" key={claveCarrito(producto)}>
      {producto.image && <img src={producto.image} alt="" width="48" height="48" />}
      <span>{producto.name} × {producto.quantity}</span>
      <span>{monto(precio)} c/u</span>
      <strong>{monto(actual?.subtotal ?? producto.quantity * precio)}</strong>
    </div>;
  });
  const subtotal = compra?.subtotal ?? carrito.reduce((total, p) => total + p.price * p.quantity, 0);
  const costo = compra?.envio.costo ?? metodo?.costo ?? 0;
  return <aside id="resumen-checkout">
    <h3>RESUMEN DEL PEDIDO</h3>
    <div id="productos-checkout">{lineas.length ? lineas : <p>Tu carrito está vacío.</p>}</div>
    <div className="linea-checkout"><span>Subtotal</span><span>{monto(subtotal)}</span></div>
    <div className="linea-checkout"><span>Envío</span><span>{monto(costo)}</span></div>
    <div className="linea-checkout total-checkout"><span>Total</span><strong>{monto(compra?.total ?? Number(subtotal) + Number(costo))}</strong></div>
    <p>{compra ? "Precios y disponibilidad verificados por el servidor." : "Importes estimados. Revisa el resumen antes de confirmar."}</p>
  </aside>;
}

export function CheckoutTemplate({ carrito, referencias, idDireccion, idMetodo, metodo,
  onDireccion, onMetodo, error, ocupado, listo, cotizacion, reintento, venta, onSubmit }) {
  if (venta) {
    const { compra } = venta;
    return <main id="checkout-content">
      <h2>Compra registrada</h2>
      <p>Pedido #{venta.idVenta} · Estado: {venta.estado}</p>
      {venta.fecha && <p>Fecha: {new Date(venta.fecha).toLocaleString("es-CL")}</p>}
      <ul>{compra.productos.map((p) => <li key={p.idProducto}>
        {p.nombre} × {p.cantidad} · {monto(p.precioUnitario)} c/u · {monto(p.subtotal)}
      </li>)}</ul>
      <p>Entrega: {compra.envio.nombre}{compra.direccion && " · " + direccionTexto(compra.direccion)}</p>
      <p>Total registrado: {monto(compra.total)}</p>
      <p>Pedido registrado sin cobro.</p>
      <Link to="/home">Volver al catálogo</Link>
    </main>;
  }
  return <main id="checkout-content">
    <h2>FINALIZAR COMPRA</h2>
    <div id="contenedor-checkout">
      <form id="datos-compra" onSubmit={onSubmit}>
        <h3>ENTREGA</h3>
        {!referencias && !error && <p role="status">Cargando opciones de entrega…</p>}
        {error && <p role="alert">{error}</p>}
        {referencias && <>
          <label className="campo-formulario">Método de envío
            <select className="checkout-input" value={idMetodo} disabled={ocupado} onChange={(e) => onMetodo(e.target.value)}>
              <option value="">Selecciona un método</option>
              {referencias.metodos.map((item) => <option key={item.idMetodoEnvio} value={item.idMetodoEnvio}>
                {item.nombre} · {monto(item.costo)}
              </option>)}
            </select>
          </label>
          {!referencias.metodos.length && <p>No hay métodos de envío disponibles.</p>}
          {metodo?.requiereDireccion && <label className="campo-formulario">Dirección de entrega
            <select className="checkout-input" value={idDireccion} disabled={ocupado} onChange={(e) => onDireccion(e.target.value)}>
              <option value="">Selecciona una dirección</option>
              {referencias.direcciones.map((item) => <option key={item.idDireccion} value={item.idDireccion}>
                {direccionTexto(item)}
              </option>)}
            </select>
          </label>}
          {!referencias.direcciones.length && <p><Link to="/direcciones">Agregar dirección</Link></p>}
        </>}
        {carrito.some((p) => !p.idProducto) && <p>Vuelve a agregar desde el catálogo los productos antiguos sin ID.</p>}
        <p>El pedido se registra sin cobro.</p>
        <button type="submit" className="checkout-submit" disabled={!listo || ocupado}>
          {ocupado ? "Procesando…" : reintento ? "Reintentar confirmación" : cotizacion ? "Confirmar compra" : "Revisar pedido"}
        </button>
      </form>
      <Resumen carrito={carrito} compra={cotizacion} metodo={metodo} />
    </div>
    <div className="checkout-back"><Link to="/cart">Volver al carrito</Link></div>
  </main>;
}
