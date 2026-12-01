import React from "react";
import { Listafiltro } from "../molecule/Listafiltro";
import { EyebrowText } from "../atomic/Etiqueta";
import { MensajeSpan } from "../molecule/mensajeSpan";
import "../../styles/pages/homePage.css";

export function HomeTemplate({
  children,
  stock = 0,
  nombreProducto,
  activeFilter,
  onFilterChange,
  categorias,
  mostrarFiltros = true,
  cargando = false,
  error = false,
  seccion = "CATÁLOGO",
  titulo = "Productos disponibles",
  mensajeConteo = `${stock} artículos en stock`,
  mensajeVacio = "No hay productos disponibles",
  mensajeCarga = "Cargando catálogo…",
  mensajeError = "No se pudo cargar el catálogo.",
}) {
  const clasePlantilla = mostrarFiltros
    ? "home-template"
    : "home-template home-template-sin-filtros";
  const catalogoListo = !cargando && !error;

  return (
    <>
      {nombreProducto && (
        <div className="span-container">
          <MensajeSpan texto={nombreProducto} className="mensaje-alerta" />
        </div>
      )}

      <div className={clasePlantilla}>
        {mostrarFiltros && (
          <aside className="filter-section">
            <EyebrowText>FILTROS</EyebrowText>
            <Listafiltro activeFilter={activeFilter} onFilterChange={onFilterChange} categorias={categorias} />
          </aside>
        )}

        <main className="catalog-section">
          <div className="catalog-header">
            <div>
              <EyebrowText>{seccion}</EyebrowText>
              <h2>{titulo}</h2>
            </div>
            {catalogoListo && <span className="stock-note">{mensajeConteo}</span>}
          </div>

          <div className="product-grid">
            {cargando && <p role="status">{mensajeCarga}</p>}
            {error && <p role="alert">{mensajeError}</p>}
            {catalogoListo && stock === 0 && <p role="status">{mensajeVacio}</p>}
            {catalogoListo && stock > 0 && children}
          </div>
        </main>
      </div>
    </>
  );
}
