import React, { useEffect, useState } from "react";
import { listarCatalogo } from "../services/catalogo";
import { ProductCard } from "../components/organism/CardProducto";
import { HomeTemplate } from "../components/template/HomeTemplate";
import "../styles/pages/homePage.css";

export function Home({ agregarAlCarrito }) {
  const [nombreProducto, setNombreProducto] = useState("");
  const [catalogo, setCatalogo] = useState({ cargando: true, productos: [], error: false });

  useEffect(() => {
    const controller = new AbortController();
    listarCatalogo(controller.signal)
      .then((productos) => {
        if (!controller.signal.aborted) setCatalogo({ cargando: false, productos, error: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setCatalogo({ cargando: false, productos: [], error: true });
      });

    return () => controller.abort();
  }, []);

  function agregarProducto(producto) {
    agregarAlCarrito(producto);
    setNombreProducto(producto.name);
    setTimeout(() => setNombreProducto(""), 3000);
  }

  return (
    <HomeTemplate
      stock={catalogo.productos.length}
      nombreProducto={nombreProducto}
      mostrarFiltros={false}
      cargando={catalogo.cargando}
      error={catalogo.error}
    >
      {catalogo.productos.map((product) => (
        <ProductCard key={product.idProducto} product={product} onAgregarProducto={agregarProducto} />
      ))}
    </HomeTemplate>
  );
}
