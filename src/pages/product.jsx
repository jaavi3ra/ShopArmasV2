import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ProductTemplate } from "../components/template/ProductTemplate";
import { obtenerDetallePorSlug } from "../services/catalogo";
import "../styles/pages/product.css";

export function Product({ agregarAlCarrito }) {
  const { id } = useParams();
  return <DetalleProducto key={id} slug={id} agregarAlCarrito={agregarAlCarrito} />;
}

function DetalleProducto({ slug, agregarAlCarrito }) {
  const [cantidad, setCantidad] = useState(1);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    obtenerDetallePorSlug(slug, controller.signal)
      .then((detalle) => {
        if (!controller.signal.aborted) setResultado(detalle);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResultado({ error: true });
      });

    return () => controller.abort();
  }, [slug]);

  return (
    <div className="product-page">
      {!resultado && <p role="status">Cargando producto…</p>}
      {resultado?.error && <p role="alert">No se pudo cargar el producto.</p>}
      {resultado && !resultado.error && !resultado.producto && (
        <p role="status">Producto no encontrado. <Link to="/home">Volver al catálogo</Link></p>
      )}
      {resultado?.producto && (
        <ProductTemplate
          producto={resultado.producto}
          productosRelacionados={resultado.relacionados}
          cantidad={cantidad}
          onCantidadChange={setCantidad}
          onAddToCart={agregarAlCarrito}
        />
      )}
    </div>
  );
}
