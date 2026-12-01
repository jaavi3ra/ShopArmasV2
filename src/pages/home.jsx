import React, { useEffect, useState } from "react";
import { listarCatalogo, listarFiltrosCatalogo } from "../services/catalogo";
import { ProductCard } from "../components/organism/CardProducto";
import { HomeTemplate } from "../components/template/HomeTemplate";

const filtrosIniciales = {
  categorias: [
    { value: 1, text: "Pistolas" },
    { value: 2, text: "Subfusil" },
    { value: 3, text: "Rifles" },
    { value: 4, text: "Escopetas" },
    { value: 5, text: "Cuerpo a cuerpo" },
    { value: 6, text: "Munición" },
  ],
  categoriaPorSubcategoria: new Map([[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]]),
};

export function Home({ agregarAlCarrito }) {
  const [nombreProducto, setNombreProducto] = useState("");
  const [catalogo, setCatalogo] = useState({ cargando: true, productos: [], error: false });

  const [filtro, setFiltro] = useState("Todos");
  const [filtros, setFiltros] = useState(filtrosIniciales);

  useEffect(() => {
    const controller = new AbortController();
    listarCatalogo(controller.signal)
      .then((productos) => {
        if (!controller.signal.aborted) setCatalogo({ cargando: false, productos, error: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setCatalogo({ cargando: false, productos: [], error: true });
      });

    listarFiltrosCatalogo(controller.signal)
      .then((datos) => {
        if (!controller.signal.aborted) setFiltros(datos);
      })
      .catch(() => { /* Conserva las categorías iniciales si la API no responde. */ });

    return () => controller.abort();
  }, []);

  function agregarProducto(producto) {
    agregarAlCarrito(producto);
    setNombreProducto(producto.name);
    setTimeout(() => setNombreProducto(""), 3000);
  }

  const productosVisibles = filtro === "Todos"
    ? catalogo.productos
    : catalogo.productos.filter((producto) => filtros?.categoriaPorSubcategoria.get(producto.idSubcategoria) === filtro);

  return (
    <HomeTemplate
      stock={productosVisibles.length}
      nombreProducto={nombreProducto}
      activeFilter={filtro}
      onFilterChange={setFiltro}
      categorias={filtros?.categorias ?? []}
      cargando={catalogo.cargando}
      error={catalogo.error}
    >
      {productosVisibles.map((product) => (
        <ProductCard key={product.idProducto} product={product} onAgregarProducto={agregarProducto} />
      ))}
    </HomeTemplate>
  );
}
