import React, { useEffect, useState } from "react";
import { FavoriteButton } from "../components/molecule/FavoriteButton";
import { ProductRelacionado } from "../components/molecule/ProductRelacionado";
import { useFavorites } from "../favorites/FavoritesContext";
import { listarCatalogo } from "../services/catalogo";
import "../styles/pages/product.css";

function StashList({ items }) {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(false);
  const shouldLoad = items.size > 0 || catalog !== null || error;

  useEffect(() => {
    if (!shouldLoad) return;
    const controller = new AbortController();
    listarCatalogo(controller.signal).then(
      (products) => {
        if (!controller.signal.aborted) {
          setCatalog(new Map(products.map((product) => [product.idProducto, product])));
        }
      },
      () => { if (!controller.signal.aborted) setError(true); },
    );
    return () => controller.abort();
  }, [shouldLoad]);

  if (!items.size) return <p>Aún no tienes favoritos.</p>;
  if (error) return <p role="alert">No se pudo cargar el catálogo de favoritos.</p>;
  if (!catalog) return <p role="status">Cargando productos favoritos…</p>;

  return (
    <ul className="productos-relacionados-grid stash-products">
      {[...items.keys()].map((idProducto) => {
        const product = catalog.get(idProducto);
        return (
          <li key={idProducto}>
            {product ? (
              <>
                <ProductRelacionado product={product} />
                <p>${product.price.toLocaleString("es-CL")}</p>
              </>
            ) : <p>Producto no disponible</p>}
            <FavoriteButton idProducto={idProducto} name={product?.name ?? `producto ${idProducto}`} inline />
          </li>
        );
      })}
    </ul>
  );
}

export function Stash() {
  const favorites = useFavorites();
  const items = favorites?.items;

  return (
    <div className="Stash-page">
      <main className="Stash-content home-page">
        <h1>Stash</h1>
        {favorites?.loading && <p role="status">Cargando favoritos…</p>}
        {favorites?.error && <p role="alert">{favorites.error}</p>}
        {items && !favorites.loading && !favorites.error && (
          <StashList items={items} />
        )}
      </main>
    </div>
  );
}
