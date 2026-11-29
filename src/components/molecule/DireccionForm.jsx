import React, { useState } from "react";

const campos = [
  ["calle", "Calle", 150, true],
  ["numero", "Número", 20, true],
  ["departamento", "Departamento", 50, false],
  ["codigoPostal", "Código postal", 15, false],
  ["referencia", "Referencia", 255, false],
];

export function DireccionForm({ direccion, comunas, ocupado, guardar, cancelar }) {
  const [valores, setValores] = useState(() => Object.fromEntries(
    campos.map(([id]) => [id, direccion?.[id] ?? ""]),
  ));
  const [comuna, setComuna] = useState("");
  const [errores, setErrores] = useState({});
  const actual = comunas.some(({ idComuna }) => idComuna === direccion?.idComuna);

  function enviar(evento) {
    evento.preventDefault();
    const invalidos = {};
    const datos = { calle: valores.calle.trim(), numero: valores.numero.trim() };
    for (const [id, etiqueta, limite, obligatorio] of campos) {
      const valor = valores[id].trim();
      if (obligatorio && !valor) invalidos[id] = `${etiqueta} es obligatorio.`;
      else if (valores[id].length > limite) invalidos[id] = `Máximo ${limite} caracteres.`;
      if (!obligatorio && valores[id] !== (direccion?.[id] ?? "")) datos[id] = valor || null;
    }

    const idComuna = Number(comuna);
    if (comunas.some((item) => item.idComuna === idComuna)) datos.idComuna = idComuna;
    else if (!direccion) invalidos.comuna = "Selecciona una comuna válida.";
    setErrores(invalidos);
    if (!Object.keys(invalidos).length) guardar(datos);
  }

  return (
    <form className="address-form" onSubmit={enviar} noValidate aria-label={direccion ? "Editar dirección" : "Nueva dirección"}>
      <fieldset disabled={ocupado}>
        <legend>{direccion ? "Editar dirección" : "Nueva dirección"}</legend>
        {campos.map(([id, etiqueta, limite, obligatorio]) => (
          <div className="address-field" key={id}>
            <label htmlFor={`direccion-${id}`}>{etiqueta}</label>
            <input
              className="form-control"
              id={`direccion-${id}`}
              type="text"
              maxLength={limite}
              required={obligatorio}
              value={valores[id]}
              aria-invalid={Boolean(errores[id])}
              aria-describedby={errores[id] ? `error-${id}` : undefined}
              onChange={(evento) => setValores({ ...valores, [id]: evento.target.value })}
            />
            {errores[id] && <small id={`error-${id}`}>{errores[id]}</small>}
          </div>
        ))}
        <div className="address-field">
          <label htmlFor="direccion-comuna">Comuna</label>
          <select
            className="form-select"
            id="direccion-comuna"
            value={comuna}
            disabled={!comunas.length}
            required={!direccion}
            aria-invalid={Boolean(errores.comuna)}
            aria-describedby={errores.comuna ? "error-comuna" : undefined}
            onChange={(evento) => setComuna(evento.target.value)}
          >
            <option value="">{direccion ? actual ? "Conservar comuna actual" : "Conservar comuna no disponible" : "Selecciona una comuna"}</option>
            {comunas.map(({ idComuna, nombreComuna }) => <option key={idComuna} value={idComuna}>{nombreComuna}</option>)}
          </select>
          {errores.comuna && <small id="error-comuna">{errores.comuna}</small>}
        </div>
        <div className="address-actions">
          <button type="submit" className="auth-submit" disabled={!direccion && !comunas.length}>Guardar dirección</button>
          <button type="button" className="auth-tab" onClick={cancelar}>Cancelar</button>
        </div>
      </fieldset>
    </form>
  );
}
