import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { listarComunas } from "../services/comunas";
import { listarDirecciones } from "../services/direcciones";
import { confirmarCompra, cotizarCompra, listarMetodos } from "../services/compra";
import { CheckoutTemplate } from "../components/template/CheckoutTemplate";

function leerIntento(clave) {
  try {
    return JSON.parse(sessionStorage.getItem(clave));
  } catch {
    return null;
  }
}

export function Checkout({ carrito, setCarrito }) {
  const { user, token } = useAuth();
  return <CheckoutSesion key={user?.idUsuario} usuario={user?.idUsuario}
    token={token} carrito={carrito} setCarrito={setCarrito} />;
}

function CheckoutSesion({ usuario, token, carrito, setCarrito }) {
  const claveSesion = "shoparmas.compra." + usuario;
  const [intento, setIntento] = useState(() => leerIntento(claveSesion));
  const [idDireccion, setDireccion] = useState(() => intento?.pedido.idDireccion ?? "");
  const [idMetodo, setMetodo] = useState(() => intento?.pedido.idMetodoEnvio ?? "");
  const [referencias, setReferencias] = useState(null);
  const [comunas, setComunas] = useState([]);
  const [errorReferencias, setErrorReferencias] = useState("");
  const [error, setError] = useState("");
  const [cotizacion, setCotizacion] = useState(null);
  const [venta, setVenta] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const bloqueo = useRef(false);

  useEffect(() => {
    const control = new AbortController();
    const sesion = { token, signal: control.signal };
    Promise.all([listarDirecciones(sesion), listarMetodos(sesion)])
      .then(([direcciones, metodos]) => {
        if (!control.signal.aborted) setReferencias({ direcciones, metodos });
      })
      .catch(() => {
        if (!control.signal.aborted) setErrorReferencias("No se pudieron cargar las opciones de entrega.");
      });
    listarComunas(sesion)
      .then((datos) => { if (!control.signal.aborted) setComunas(datos); })
      .catch(() => { /* Las direcciones siguen disponibles aunque falte su etiqueta de comuna. */ });
    return () => control.abort();
  }, [token]);

  const metodo = referencias?.metodos.find((item) => item.idMetodoEnvio === Number(idMetodo));
  const productos = carrito.map(({ idProducto, quantity }) => ({ idProducto, cantidad: quantity }))
    .sort((a, b) => a.idProducto - b.idProducto);
  const pedido = {
    idDireccion: metodo?.requiereDireccion ? Number(idDireccion) || null : null,
    idMetodoEnvio: Number(idMetodo), productos,
  };
  const firma = JSON.stringify(pedido);
  const listo = Boolean(metodo && (!metodo.requiereDireccion || pedido.idDireccion) && productos.length &&
    productos.every((item) => Number.isInteger(item.idProducto) && item.idProducto > 0 &&
      Number.isInteger(item.cantidad) && item.cantidad > 0));
  const cotizado = cotizacion?.firma === firma ? cotizacion.datos : null;
  // La venta puede existir aunque el método o la dirección ya no estén disponibles.
  const firmaReintento = JSON.stringify({
    ...pedido,
    idDireccion: Number(idDireccion) || null,
  });
  const reintento = intento?.firma === firmaReintento ? intento : null;

  function guardarIntento(valor) {
    if (valor) sessionStorage.setItem(claveSesion, JSON.stringify(valor));
    else sessionStorage.removeItem(claveSesion);
    setIntento(valor);
  }

  async function enviar(evento) {
    evento.preventDefault();
    if ((!listo && !reintento) || bloqueo.current) return;
    bloqueo.current = true;
    setOcupado(true);
    setError("");
    try {
      if (!cotizado && !reintento) {
        setCotizacion({ firma, datos: await cotizarCompra(pedido, { token }) });
        return;
      }
      const actual = reintento ?? {
        firma, pedido: { ...pedido, revisionPrecio: cotizado.revisionPrecio,
          claveIdempotencia: crypto.randomUUID() },
      };
      guardarIntento(actual);
      const confirmacion = await confirmarCompra(actual.pedido, { token });
      if (!Number.isInteger(confirmacion?.idVenta) || !confirmacion.compra) {
        throw new Error("Confirmación incompleta");
      }
      setVenta(confirmacion);
      const compradas = new Map(actual.pedido.productos.map((p) => [p.idProducto, p.cantidad]));
      setCarrito((actuales) => actuales.map((p) => ({
        ...p, quantity: p.quantity - (compradas.get(p.idProducto) ?? 0),
      })).filter((p) => p.quantity > 0));
      guardarIntento(null);
    } catch (fallo) {
      if (fallo.codigo === "PRECIO_CAMBIO") {
        guardarIntento(null);
        setCotizacion(null);
        setError("Cambió el precio o la entrega. Revisa un nuevo resumen antes de confirmar.");
      } else {
        if (fallo.codigo && fallo.status >= 400 && fallo.status < 500 && fallo.status !== 401) {
          guardarIntento(null);
          setCotizacion(null);
        }
        setError(fallo.detalle || (fallo.status === 401
          ? "Tu sesión expiró. Vuelve a iniciar sesión."
          : "No se pudo confirmar el pedido. Tu carrito se conserva."));
      }
    } finally {
      bloqueo.current = false;
      setOcupado(false);
    }
  }

  const nombresComunas = new Map(comunas.map((comuna) => [comuna.idComuna, comuna.nombreComuna]));
  const opciones = referencias && {
    ...referencias,
    direcciones: referencias.direcciones.map((direccion) => ({
      ...direccion, comuna: nombresComunas.get(direccion.idComuna),
    })),
  };
  return <CheckoutTemplate carrito={carrito} referencias={opciones} idDireccion={idDireccion}
    idMetodo={idMetodo} metodo={metodo} onDireccion={setDireccion} onMetodo={(id) => { setMetodo(id); setDireccion(""); }}
    error={error || errorReferencias} ocupado={ocupado} listo={listo || Boolean(reintento)} cotizacion={cotizado}
    reintento={Boolean(reintento)} venta={venta} onSubmit={enviar} />;
}
