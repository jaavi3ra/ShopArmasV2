import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { AdminTemplate } from "../components/template/AdminTemplate";
import { referenciaImagenValida } from "../data/imagenProducto";
import { resolverUrlImagen } from "../services/apiClient";
import * as api from "../services/adminProductos";
import "../styles/pages/adminPage.css";

const vacio = {
  nombreProducto: "", slug: "", descripcion: "", precio: "", stock: 0,
  puntosRp: 0, idSubcategoria: "", idEstadoArma: "", dano: 0,
  precisionArma: 0, alcance: 0, esDrop: false, activo: true,
};
const numeros = ["precio", "stock", "puntosRp", "idSubcategoria", "idEstadoArma", "dano", "precisionArma", "alcance"];
const campos = [
  ["nombreProducto", "Nombre", { required: true, maxLength: 150 }],
  ["slug", "Slug", { required: true, maxLength: 160 }],
  ["precio", "Precio", { type: "number", required: true, min: 0, max: 9999999999.99, step: 0.01 }],
  ["stock", "Stock", { type: "number", required: true, min: 0, max: 2147483647 }],
  ["puntosRp", "Puntos RP", { type: "number", required: true, min: 0, max: 2147483647 }],
  ...[["dano", "Daño"], ["precisionArma", "Precisión"], ["alcance", "Alcance"]].map(
    ([campo, etiqueta]) => [campo, etiqueta, { type: "number", required: true, min: 0, max: 100 }],
  ),
];

function payload(producto) {
  const datos = Object.fromEntries(Object.keys(vacio).map((campo) => [campo, producto[campo]]));
  numeros.forEach((campo) => { datos[campo] = Number(datos[campo]); });
  datos.nombreProducto = datos.nombreProducto.trim();
  datos.slug = datos.slug.trim();
  return datos;
}

function FormularioProducto({ inicial, referencias, guardar }) {
  const [datos, setDatos] = useState(inicial);
  const { categorias, subcategorias, estados } = referencias;
  const referenciasValidas = subcategorias.length > 0 && estados.length > 0;
  const cambiar = ({ target: { name, value, type, checked } }) => {
    setDatos((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  function enviar(evento) {
    evento.preventDefault();
    const cuerpo = payload(datos);
    if (!cuerpo.nombreProducto || !cuerpo.slug) {
      evento.currentTarget.elements[!cuerpo.nombreProducto ? "nombreProducto" : "slug"].focus();
      return;
    }
    guardar(cuerpo);
  }

  return (
    <form id="admin-product-form" className="admin-form" onSubmit={enviar}>
      {campos.map(([campo, etiqueta, props]) => (
        <label className="admin-field" key={campo}>
          {etiqueta}
          <input {...props} name={campo} value={datos[campo]} onChange={cambiar}
            pattern={campo === "nombreProducto" ? ".*\\S.*" : campo === "slug" ? "[^\\s\\/]+" : undefined} />
        </label>
      ))}
      <label className="admin-field full-width">
        Descripción
        <textarea name="descripcion" value={datos.descripcion ?? ""} onChange={cambiar} />
      </label>
      <label className="admin-field">
        Subcategoría
        <select required name="idSubcategoria" value={datos.idSubcategoria} onChange={cambiar}>
          <option value="">Selecciona una subcategoría</option>
          {subcategorias.map((item) => {
            const categoria = categorias.find((c) => c.idCategoria === item.idCategoria);
            return <option value={item.idSubcategoria} key={item.idSubcategoria}>
              {categoria ? categoria.nombreCategoria + " / " : ""}{item.nombreSubcategoria}
            </option>;
          })}
        </select>
      </label>
      <label className="admin-field">
        Estado del arma
        <select required name="idEstadoArma" value={datos.idEstadoArma} onChange={cambiar}>
          <option value="">Selecciona un estado</option>
          {estados.map((item) => <option key={item.idEstadoArma} value={item.idEstadoArma}>{item.nombreEstado}</option>)}
        </select>
      </label>
      <label className="admin-drop-field"><input name="esDrop" type="checkbox" checked={datos.esDrop} onChange={cambiar} /> Es drop</label>
      {!referenciasValidas && <p role="alert">Se requiere al menos una subcategoría y un estado para guardar productos.</p>}
    </form>
  );
}

async function convertirImagenWebp(archivo) {
  if (archivo.type === "image/webp") return archivo;

  const imagen = await createImageBitmap(archivo);
  try {
    const escala = Math.min(1, 4096 / Math.max(imagen.width, imagen.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(imagen.width * escala));
    canvas.height = Math.max(1, Math.round(imagen.height * escala));
    const contexto = canvas.getContext("2d");
    if (!contexto) throw new Error("No se pudo iniciar Canvas.");

    contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolver) => canvas.toBlob(resolver, "image/webp", 0.9));
    if (blob?.type !== "image/webp") throw new Error("No se pudo exportar a WebP.");

    const nombre = archivo.name.replace(/\.[^.]+$/, "") + ".webp";
    return new File([blob], nombre, { type: "image/webp" });
  } finally {
    imagen.close();
  }
}

function FormularioImagen({ imagen, ocupado, guardar, cancelar }) {
  const [url, setUrl] = useState(imagen?.urlImagen ?? "");
  const [principal, setPrincipal] = useState(imagen?.imagenPrincipal ?? false);
  const [archivo, setArchivo] = useState(imagen?.archivo ?? null);
  const [vista, setVista] = useState("");
  useEffect(() => {
    if (!archivo) {
      setVista("");
      return;
    }
    const urlLocal = URL.createObjectURL(archivo);
    setVista(urlLocal);
    return () => URL.revokeObjectURL(urlLocal);
  }, [archivo]);
  const [error, setError] = useState(false);
  const ruta = url.trim();
  const vistaPrevia = archivo ? vista : referenciaImagenValida(ruta) ? resolverUrlImagen(ruta) : "";
  return (
    <form className="admin-form admin-image-form" onSubmit={(evento) => {
      evento.preventDefault();
      if (!archivo && !referenciaImagenValida(ruta)) return setError(true);
      setError(false);
      guardar(archivo ? { archivo, imagenPrincipal: principal } : { urlImagen: ruta, imagenPrincipal: principal });
    }}>
      <label className="admin-field">Referencia de imagen
        <input required={!archivo} disabled={Boolean(archivo) || ocupado} maxLength={500} value={url} onChange={(evento) => { setUrl(evento.target.value); setError(false); }} />
      </label>
      <label className="admin-field">Archivo WEBP
        <input type="file" accept="image/webp,image/jpeg,image/png,.webp,.jpg,.jpeg,.png" disabled={ocupado || ruta.length > 0} onChange={(evento) => {
          setArchivo(evento.target.files[0] ?? null);
          setError(false);
        }} />
      </label>
      <div className="admin-form-actions admin-image-actions">
        <button className="admin-btn" disabled={ocupado}>Guardar imagen</button>
        <button type="button" className="admin-btn secondary" disabled={ocupado} onClick={cancelar}>Cancelar imagen</button>
      </div>
      <label className="admin-image-primary"><input type="checkbox" checked={principal} onChange={(evento) => setPrincipal(evento.target.checked)} /> Imagen principal</label>
      {vistaPrevia && <div className="admin-product-image"><img src={vistaPrevia} alt="Vista previa de imagen" /></div>}
      {archivo && ocupado && <p role="status">Procesando y convirtiendo imagen a WebP…</p>}
      {error && <p role="alert">Ingresa una URL HTTP(S) o una ruta que comience con /.</p>}
    </form>
  );
}

export function Admin() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [productos, setProductos] = useState(null);
  const [referencias, setReferencias] = useState(null);
  const [errorLista, setErrorLista] = useState("");
  const [errorReferencias, setErrorReferencias] = useState("");
  const [error, setError] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [producto, setProducto] = useState(null);
  const [imagenPendiente, setImagenPendiente] = useState(null);
  const [imagen, setImagen] = useState(null);
  const bloqueo = useRef(false);

  async function cargarLista(signal) {
    setErrorLista("");
    try {
      const lista = await api.listarProductos(signal);
      if (!signal?.aborted) setProductos(lista);
    } catch (fallo) {
      if (!signal?.aborted) setErrorLista(api.mensajeAdmin(fallo));
    }
  }

  async function cargarReferencias(signal) {
    setErrorReferencias("");
    try {
      const resultado = await api.consultarReferencias(signal);
      if (!signal?.aborted) setReferencias(resultado);
    } catch (fallo) {
      if (!signal?.aborted) setErrorReferencias(api.mensajeAdmin(fallo));
    }
  }

  useEffect(() => {
    const control = new AbortController();
    cargarLista(control.signal);
    cargarReferencias(control.signal);
    return () => control.abort();
  }, []);

  async function operar(accion) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    setOcupado(true);
    setError("");
    setConfirmacion("");
    try {
      await accion();
    } catch (fallo) {
      setError(api.mensajeAdmin(fallo));
      if (fallo.status === 409) await cargarLista();
    } finally {
      bloqueo.current = false;
      setOcupado(false);
    }
  }

  function abrirProducto(id) {
    operar(async () => {
      const detalle = await api.consultarProducto(id);
      setProducto(detalle);
      setImagenPendiente(null);
      setImagen(null);
    });
  }

  function cerrarFormulario() {
    setProducto(null);
    setImagenPendiente(null);
    setImagen(null);
    setError("");
  }

  function guardarProducto(datos) {
    operar(async () => {
      if (producto.idProducto) {
        const { activo, ...edicion } = datos;
        await api.editarProducto(producto.idProducto, { ...edicion, revision: producto.revision });
        cerrarFormulario();
        setConfirmacion("Producto actualizado.");
      } else {
        const creado = await api.crearProducto(datos);
        setProducto(creado);
        setConfirmacion("Producto creado.");
        await cargarLista();
        if (imagenPendiente) {
          setImagen(imagenPendiente);
          await persistirImagen(creado.idProducto, imagenPendiente);
          setImagenPendiente(null);
          setConfirmacion("Producto e imagen guardados.");
        }
        setImagen(null);
      }
      await cargarLista();
    });
  }

  function cambiarPublicacion(item) {
    const accion = item.activo ? "desactivar" : "activar";
    if (!window.confirm("¿Quieres " + accion + " este producto?")) return;
    operar(async () => {
      await api.cambiarPublicacion(item.idProducto, { activo: !item.activo, revision: item.revision });
      setConfirmacion(item.activo ? "Producto desactivado." : "Producto activado.");
      await cargarLista();
    });
  }

  function guardarImagen(datos) {
    operar(async () => {
      let datosPreparados = datos;
      if (datos.archivo) {
        try {
          const archivo = await convertirImagenWebp(datos.archivo);
          datosPreparados = { ...datos, archivo };
        } catch {
          setError("No se pudo preparar la imagen. Selecciona un archivo JPG, PNG o WebP válido.");
          return;
        }
      }

      if (!producto.idProducto) {
        setImagenPendiente(datosPreparados);
        setImagen(null);
        setConfirmacion("La imagen se guardará al crear el producto.");
        return;
      }

      await persistirImagen(producto.idProducto, datosPreparados, imagen?.idImagen);
      setImagenPendiente(null);
      setImagen(null);
      setConfirmacion("Imagen guardada.");
      await cargarLista();
    });
  }

  function persistirImagen(idProducto, datos, idImagen) {
    const { archivo, imagenPrincipal, urlImagen } = datos;
    if (archivo) return api.subirImagen({ archivo, imagenPrincipal, idProducto, idImagen });

    const cuerpo = { urlImagen, imagenPrincipal, idProducto };
    return idImagen == null ? api.crearImagen(cuerpo) : api.editarImagen(idImagen, cuerpo);
  }

  const nueva = () => { cerrarFormulario(); setProducto(vacio); setConfirmacion(""); };
  return (
    <AdminTemplate>
      <aside className="admin-sidebar">
        <p className="admin-logo">ShopArmas</p>
        <h1 className="admin-title">Administrador</h1>
        <nav className="admin-menu">
          <button disabled={ocupado} type="button" onClick={cerrarFormulario}>Productos</button>
          <button disabled={ocupado} type="button" onClick={nueva}>Agregar producto</button>
          <button type="button" className="admin-logout" onClick={() => {
            logout();
            navigate("/", { replace: true });
          }}>Volver a la tienda</button>
        </nav>
      </aside>
      <section className="admin-content">
        {ocupado && <p role="status">Procesando…</p>}
        {error && <p role="alert">{error}</p>}
        {confirmacion && <p role="status">{confirmacion}</p>}
        {errorReferencias && <p role="alert">{errorReferencias} <button type="button" onClick={() => cargarReferencias()}>Reintentar referencias</button></p>}
        {producto ? (
          <section className="admin-panel">
            <h2 className="admin-editor-title">{producto.idProducto ? "Editar producto" : "Agregar producto"}</h2>
            {referencias ? <FormularioProducto key={producto.idProducto ?? "nuevo"} inicial={producto}
              referencias={referencias} guardar={guardarProducto} />
              : !errorReferencias && <p role="status">Cargando referencias…</p>}
            <section aria-label="Imagen del producto">
              {imagen ? <FormularioImagen imagen={imagen}
                ocupado={ocupado} guardar={guardarImagen} cancelar={() => setImagen(null)} />
                : <button type="button" className="admin-btn" disabled={ocupado}
                    onClick={() => setImagen(imagenPendiente ?? {})}>Agregar imagen</button>}
            </section>
            {referencias && <div className="admin-form-actions admin-product-actions">
              <button type="submit" form="admin-product-form" className="admin-btn"
                disabled={ocupado || !referencias.subcategorias.length || !referencias.estados.length}>
                {producto.idProducto ? "Guardar cambios" : "Crear producto"}
              </button>
              <button type="button" className="admin-btn secondary" disabled={ocupado} onClick={cerrarFormulario}>Cancelar</button>
            </div>}
          </section>
        ) : (
          <section className="admin-panel">
            <h2>Productos</h2>
            {errorLista && <p role="alert">{errorLista} <button type="button" onClick={() => cargarLista()}>Reintentar listado</button></p>}
            {!productos && !errorLista && <p role="status">Cargando productos…</p>}
            {productos?.length === 0 && <p>No hay productos registrados.</p>}
            <div className="admin-product-grid">
              {productos?.map((item) => {
                const subcategoria = referencias?.subcategorias.find((sub) => sub.idSubcategoria === item.idSubcategoria);
                const categoria = referencias?.categorias.find((cat) => cat.idCategoria === subcategoria?.idCategoria);
                const estado = referencias?.estados.find((est) => est.idEstadoArma === item.idEstadoArma);
                return <article className="admin-product-card" key={item.idProducto}>
                  <h3>{item.nombreProducto}</h3>
                  <p>#{item.idProducto} · {item.activo ? "Activo" : "Inactivo"}</p>
                  <p>{item.descripcion}</p>
                  <p className="admin-product-price">${Number(item.precio).toLocaleString("es-CL")} · Stock {item.stock}</p>
                  <p>{categoria && categoria.nombreCategoria + " / "}{subcategoria?.nombreSubcategoria ?? "Subcategoría #" + item.idSubcategoria}</p>
                  <p>{estado?.nombreEstado ?? "Estado #" + item.idEstadoArma}</p>
                  {item.imagenes?.filter(referenciaImagenValida).map((url, indice) =>
                    <div className="admin-product-image" key={indice}><img src={resolverUrlImagen(url)} alt={item.nombreProducto} loading="lazy" /></div>)}
                  <div className="admin-product-actions">
                    <button type="button" className="admin-btn" disabled={ocupado} onClick={() => abrirProducto(item.idProducto)}>Editar</button>
                    <button type="button" className="admin-btn danger" disabled={ocupado} onClick={() => cambiarPublicacion(item)}>
                      {item.activo ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                </article>;
              })}
            </div>
          </section>
        )}
      </section>
    </AdminTemplate>
  );
}
