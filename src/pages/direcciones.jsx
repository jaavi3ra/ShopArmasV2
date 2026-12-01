import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { DireccionForm } from "../components/molecule/DireccionForm";
import { listarComunas } from "../services/comunas";
import { crearDireccion, editarDireccion, eliminarDireccion, listarDirecciones } from "../services/direcciones";
import "../styles/pages/direcciones.css";

const mensaje = (error, recurso) => {
  if (error.status === 400) return "Revisa los campos de la dirección.";
  if (error.status === 403) return `No tienes permisos para ${recurso}.`;
  if (error.status === 404) return "La dirección o la comuna ya no está disponible.";
  return `No se pudo ${recurso}. Intenta nuevamente.`;
};

function useColeccion(cargar, token) {
  const [resultado, setResultado] = useState({});
  const [intento, setIntento] = useState(0);
  const solicitud = useRef(null);

  useEffect(() => {
    if (solicitud.current?.intento !== intento) {
      solicitud.current = { intento, promesa: cargar({ token, signal: AbortSignal.timeout(15000) }) };
    }
    let vigente = true;
    solicitud.current.promesa.then(
      (datos) => { if (vigente) setResultado({ datos, intento }); },
      (error) => { if (vigente) setResultado({ error, intento }); },
    );
    return () => { vigente = false; };
  }, [cargar, token, intento]);

  const actual = resultado.intento === intento ? resultado : {};
  return {
    ...actual,
    cargando: !actual.datos && !actual.error,
    reintentar: () => setIntento((anterior) => anterior + 1),
    actualizar: (cambiar) => setResultado((anterior) => ({ ...anterior, datos: cambiar(anterior.datos) })),
  };
}

function DireccionesDeSesion({ token }) {
  const direcciones = useColeccion(listarDirecciones, token);
  const comunas = useColeccion(listarComunas, token);
  const [formulario, setFormulario] = useState(null);
  const [confirmacion, setConfirmacion] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const mutacion = useRef(false);
  const vigente = useRef(false);
  useEffect(() => {
    vigente.current = true;
    return () => { vigente.current = false; };
  }, []);

  async function cambiar(operacion, id) {
    if (mutacion.current) return;
    mutacion.current = true;
    setOcupado(true);
    setError("");
    setAviso("");
    try {
      const resultado = await operacion({ token, signal: AbortSignal.timeout(15000) });
      if (!vigente.current) return;
      direcciones.actualizar((lista) => {
        if (!resultado) return lista.filter((item) => item.idDireccion !== id);
        if (id) return lista.map((item) => item.idDireccion === id ? resultado : item);
        return [...lista, resultado].sort((a, b) => a.idDireccion - b.idDireccion);
      });
      setFormulario(null);
      setConfirmacion(null);
      setAviso(resultado ? "Dirección guardada." : "Dirección eliminada.");
    } catch (error) {
      if (vigente.current && error.status !== 401) {
        setError(mensaje(error, "actualizar la dirección"));
        if (error.status === 404) {
          setFormulario(null);
          setConfirmacion(null);
          direcciones.reintentar();
          comunas.reintentar();
        }
      }
    } finally {
      mutacion.current = false;
      if (vigente.current) setOcupado(false);
    }
  }

  const opciones = comunas.datos ?? [];
  const nombres = new Map(opciones.map((comuna) => [comuna.idComuna, comuna.nombreComuna]));

  return (
    <main className="addresses-page">
      <h1>Mis direcciones</h1>
      {direcciones.cargando && <p role="status">Cargando direcciones…</p>}
      {direcciones.error && (
        <div>
          <p role="alert">{mensaje(direcciones.error, "cargar las direcciones")}</p>
          <button type="button" className="auth-tab" onClick={direcciones.reintentar}>Reintentar direcciones</button>
        </div>
      )}
      {comunas.cargando && <p role="status">Cargando comunas…</p>}
      {comunas.error && (
        <div>
          <p role="alert">{mensaje(comunas.error, "cargar las comunas")}</p>
          <button type="button" className="auth-tab" onClick={comunas.reintentar}>Reintentar comunas</button>
        </div>
      )}
      {comunas.datos && !opciones.length && <p>El catálogo de comunas todavía no está configurado. Por ahora puedes gestionar las direcciones existentes.</p>}
      {aviso && <p role="status">{aviso}</p>}
      {ocupado && <p role="status">Guardando cambios…</p>}
      {error && <p role="alert">{error}</p>}
      {direcciones.datos && (
        <>
          {!direcciones.datos.length && <p>Aún no tienes direcciones.</p>}
          {!formulario && !confirmacion && (
            <button type="button" className="auth-submit" disabled={!opciones.length} onClick={() => { setError(""); setFormulario({}); }}>
              Agregar dirección
            </button>
          )}
          {formulario && (
            <DireccionForm
              key={formulario.idDireccion ?? "nueva"}
              direccion={formulario.idDireccion ? formulario : null}
              comunas={opciones}
              ocupado={ocupado}
              guardar={(datos) => {
                const id = formulario.idDireccion;
                cambiar((sesion) => id ? editarDireccion(id, datos, sesion) : crearDireccion(datos, sesion), id);
              }}
              cancelar={() => { setFormulario(null); setError(""); }}
            />
          )}
          <ul className="address-list">
            {direcciones.datos.map((direccion) => (
              <li className="address-card" key={direccion.idDireccion}>
                <h2>{direccion.calle} {direccion.numero}</h2>
                <p>{nombres.get(direccion.idComuna) ?? "Comuna no disponible"}</p>
                {direccion.departamento && <p>Departamento {direccion.departamento}</p>}
                {direccion.codigoPostal && <p>Código postal {direccion.codigoPostal}</p>}
                {direccion.referencia && <p>{direccion.referencia}</p>}
                {confirmacion === direccion.idDireccion ? (
                  <div className="address-actions" aria-label="Confirmar eliminación">
                    <p>¿Eliminar esta dirección?</p>
                    <button type="button" className="auth-submit" disabled={ocupado} onClick={() => cambiar(
                      (sesion) => eliminarDireccion(direccion.idDireccion, sesion), direccion.idDireccion,
                    )}>Confirmar eliminación</button>
                    <button type="button" className="auth-tab" disabled={ocupado} onClick={() => { setConfirmacion(null); setError(""); }}>Cancelar</button>
                  </div>
                ) : (
                  <div className="address-actions">
                    <button type="button" className="auth-tab" disabled={ocupado || Boolean(formulario || confirmacion)} onClick={() => { setError(""); setFormulario(direccion); }}>Editar</button>
                    <button type="button" className="auth-tab" disabled={ocupado || Boolean(formulario || confirmacion)} onClick={() => { setError(""); setConfirmacion(direccion.idDireccion); }}>Eliminar</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

export function Direcciones() {
  const { user, token } = useAuth();
  return user && token ? <DireccionesDeSesion key={`${user.idUsuario}:${token}`} token={token} /> : null;
}
