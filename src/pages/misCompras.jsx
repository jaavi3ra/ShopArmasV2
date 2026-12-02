import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import imagenReserva from "../assets/Pistol-GTASA.webp";
import { Boton } from "../components/atomic/Boton";
import { referenciaImagenValida } from "../data/imagenProducto";
import { resolverUrlImagen } from "../services/apiClient";
import { obtenerDetalleVenta, obtenerMisVentas } from "../services/ventasService";
import "../styles/pages/misCompras.css";

const moneda = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 2,
});
const fechaCompra = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeStyle: "short" });

function useVentas(token, idVenta) {
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const sesion = { token, signal: controller.signal };
    const solicitud = idVenta === undefined
      ? obtenerMisVentas(sesion)
      : obtenerDetalleVenta(idVenta, sesion);

    solicitud.then(
      (datos) => {
        if (!controller.signal.aborted) setResultado({ intento, datos });
      },
      (error) => {
        if (!controller.signal.aborted) setResultado({ intento, error });
      },
    );

    return () => controller.abort();
  }, [token, idVenta, intento]);

  return {
    ...(resultado?.intento === intento ? resultado : null),
    reintentar: () => setIntento((anterior) => anterior + 1),
  };
}

function EstadoSolicitud({ error, reintentar, detalle }) {
  if (!error) {
    return <p role="status">{detalle ? "Cargando detalle de la compra…" : "Cargando tus compras…"}</p>;
  }

  if (error.status === 401) return <p role="alert">Tu sesión expiró. Vuelve a iniciar sesión.</p>;
  if (error.status === 404 && detalle) return <p role="alert">No encontramos esta compra en tu historial.</p>;

  return (
    <div>
      <p role="alert">{detalle ? "No se pudo cargar el detalle de la compra." : "No se pudieron cargar tus compras."}</p>
      <Boton type="button" className="auth-tab" onClick={reintentar}>Reintentar</Boton>
    </div>
  );
}

function HistorialCompras({ token }) {
  const { datos, error, reintentar } = useVentas(token);
  const ventas = datos && [...datos].sort((a, b) =>
    new Date(b.fechaVenta) - new Date(a.fechaVenta) || b.idVenta - a.idVenta,
  );

  return (
    <main className="purchases-page">
      <h1>Mis Compras</h1>
      {!ventas && <EstadoSolicitud error={error} reintentar={reintentar} />}
      {ventas?.length === 0 && (
        <div className="purchases-card">
          <p>Aún no has realizado compras</p>
          <Link className="auth-tab" to="/home">Ir al catálogo</Link>
        </div>
      )}
      {ventas?.length > 0 && (
        <ul className="purchases-list">
          {ventas.map((venta) => (
            <li className="purchases-card" key={venta.idVenta}>
              <h2>Orden #{venta.idVenta}</h2>
              <p><time dateTime={venta.fechaVenta}>{fechaCompra.format(new Date(venta.fechaVenta))}</time></p>
              <p>{venta.cantidadTotalItems} {venta.cantidadTotalItems === 1 ? "artículo" : "artículos"} · {venta.estado}</p>
              <p>Total <strong>{moneda.format(venta.total)}</strong></p>
              <Link className="auth-tab" to={`/mis-compras/${venta.idVenta}`}
                aria-label={`Ver detalle de la orden #${venta.idVenta}`}>Ver detalle</Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function Entrega({ direccion, envio }) {
  if (!direccion && !envio) return null;

  return (
    <section className="purchases-card">
      <h2>Entrega</h2>
      {envio?.nombre && <p>{envio.nombre}</p>}
      {direccion && (
        <address>
          <div>{[direccion.calle, direccion.numero].filter(Boolean).join(" ")}</div>
          {direccion.departamento && <div>Departamento {direccion.departamento}</div>}
          {direccion.comuna && <div>{direccion.comuna}</div>}
          {direccion.codigoPostal && <div>Código postal {direccion.codigoPostal}</div>}
          {direccion.referencia && <div>{direccion.referencia}</div>}
        </address>
      )}
    </section>
  );
}

function DetalleCompra({ token, idVenta }) {
  const { datos, error, reintentar } = useVentas(token, idVenta);

  return (
    <main className="purchases-page">
      <Link className="auth-tab purchases-back" to="/mis-compras">Volver a Mis Compras</Link>
      <h1>Orden #{idVenta}</h1>
      {!datos && <EstadoSolicitud error={error} reintentar={reintentar} detalle />}
      {datos && (
        <div className="purchases-detail">
          <section className="purchases-card">
            <h2>Artículos comprados</h2>
            <ul className="purchases-items">
              {datos.items.map((item) => (
                <li key={item.idProducto}>
                  <img src={referenciaImagenValida(item.urlImagen) ? resolverUrlImagen(item.urlImagen) : imagenReserva}
                    alt="" width="64" height="64" />
                  <div>
                    <strong>{item.nombreProducto}</strong>
                    <div>{item.cantidad} × {moneda.format(item.precioUnitario)}</div>
                  </div>
                  <strong>{moneda.format(item.subtotal)}</strong>
                </li>
              ))}
            </ul>
          </section>
          <section className="purchases-card">
            <h2>Resumen de la compra</h2>
            <dl className="purchases-totals">
              <dt>Subtotal</dt><dd>{moneda.format(datos.subtotal)}</dd>
              <dt>Envío</dt><dd>{moneda.format(datos.costoEnvio)}</dd>
              <dt>Total</dt><dd><strong>{moneda.format(datos.total)}</strong></dd>
            </dl>
          </section>
          <Entrega direccion={datos.direccion} envio={datos.envio} />
        </div>
      )}
    </main>
  );
}

export function MisComprasPage() {
  const { token } = useAuth();
  return <HistorialCompras key={token} token={token} />;
}

export function DetalleCompraPage() {
  const { token } = useAuth();
  const { idVenta } = useParams();
  return <DetalleCompra key={`${token}:${idVenta}`} token={token} idVenta={idVenta} />;
}
