import React from "react";
import { Listafiltro } from "../molecule/Listafiltro";
import { EyebrowText } from "../atomic/Etiqueta";
import { MensajeSpan } from "../molecule/mensajeSpan";

export function HomeTemplate({
  children,
  stock = 0,
  nombreProducto,
  activeFilter,
  onFilterChange,
  mostrarFiltros = true,
  cargando = false,
  error = false,
  textos = {},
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
            <Listafiltro activeFilter={activeFilter} onFilterChange={onFilterChange} />
          </aside>
        )}

        <main className="catalog-section">
          <div className="catalog-header">
            <div>
              <EyebrowText>{textos.etiqueta ?? "CATÁLOGO"}</EyebrowText>
              <h2>{textos.titulo ?? "Productos disponibles"}</h2>
            </div>
            {catalogoListo && <span className="stock-note">{stock} {textos.contador ?? "artículos en stock"}</span>}
          </div>

          <div className="product-grid">
            {cargando && <p role="status">{textos.cargando ?? "Cargando catálogo…"}</p>}
            {error && <p role="alert">{typeof error === "string" ? error : "No se pudo cargar el catálogo."}</p>}
            {catalogoListo && stock === 0 && <p role="status">{textos.vacio ?? "No hay productos disponibles"}</p>}
            {catalogoListo && stock > 0 && children}
          </div>
        </main>
      </div>
    </>
  );
}
