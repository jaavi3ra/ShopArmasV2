import React from "react";
import "../../styles/organism/ProductCard.css";
import { Imagen } from "../atomic/Imagen";
import { StatRow } from "../molecule/StatRow";
import { FavoriteButton } from "../molecule/FavoriteButton";
import { Link } from "react-router-dom";

export function ProductCard({ product, onAgregarProducto }) {
  return (
    <article
      className="product-card"
      data-category={product.category}
      data-product-id={product.id}
    >
      <span className="product-badge">
        {product.badge}
      </span>

      <FavoriteButton idProducto={product.idProducto} name={product.name} />

      <Link
        className="product-image"
        to={`/product/${product.id}`}
        aria-label={`Ver ${product.name}`}
      >
        <Imagen
          src={product.image}
          alt={product.name}
        />
      </Link>

      <div className="product-content">
        <span className="product-category">
          {product.category}
        </span>

        <Link
          className="product-title-link"
          to={`/product/${product.id}`}
          aria-label={`Ver ${product.name}`}
        >
          <h3 className="name-product">
            {product.name}
          </h3>
        </Link>

        <div className="weapon-stats compact">
          <StatRow
            label="Daño"
            value={product.stats.damage}
          />

          <StatRow
            label="Precisión"
            value={product.stats.accuracy}
          />

          <StatRow
            label="Alcance"
            value={product.stats.range}
          />
        </div>

        <div className="product-footer">
          <div>
            <span className="product-price">
              ${product.price.toLocaleString("es-CL")}
            </span>

            <span className="respect-points">
              +{product.rp} RP
            </span>
          </div>

          <button
            className="btn-agregar-item"
            onClick={() => onAgregarProducto(product)}
            data-id={product.id}
          >
            AGREGAR
          </button>
        </div>
      </div>
    </article>
  );
}