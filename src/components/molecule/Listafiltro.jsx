import React from "react";
import { FiltroLink } from "../atomic/Boton";
import "../../styles/molecule/Listafiltro.css";

const categoriasPredeterminadas = [
  { text: "Pistolas", value: "Pistola" },
  { text: "Subfusil", value: "Subfusil" },
  { text: "Rifles", value: "Rifle" },
  { text: "Escopetas", value: "Escopeta" },
  { text: "Cuerpo a cuerpo", value: "Cuerpo a cuerpo" },
  { text: "Municion", value: "Municion" },
];

export function Listafiltro({ activeFilter, onFilterChange, categorias = categoriasPredeterminadas }) {
  return (
    <div className="filtros">
      <ul>
        {[{ text: "Todos", value: "Todos" }, ...categorias].map(({ text, value }) => (
          <li key={value}>
            <FiltroLink text={text} value={value} active={activeFilter === value} onClick={onFilterChange} />
          </li>
        ))}
      </ul>
    </div>
  );
}
