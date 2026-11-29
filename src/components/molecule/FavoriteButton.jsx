import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useFavorites } from "../../favorites/FavoritesContext";
import "../../styles/atomic/Boton.css";

export function FavoriteButton({ idProducto, name, inline = false }) {
  const favorites = useFavorites();
  const location = useLocation();
  const navigate = useNavigate();
  const selected = favorites?.items.has(idProducto) ?? false;
  const pending = favorites?.isPending(idProducto) ?? false;
  const error = favorites?.errors.get(idProducto);
  const label = selected ? `Quitar ${name} de favoritos` : `Agregar ${name} a favoritos`;

  function click(event) {
    event.preventDefault();
    event.stopPropagation();
    if (pending || favorites?.loading) return;
    if (!favorites?.authenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    favorites.toggle(idProducto);
  }

  return (
    <>
      <button
        type="button"
        className={inline ? "favorite-btn favorite-btn--inline" : "favorite-btn"}
        aria-label={label}
        aria-pressed={selected}
        aria-busy={pending}
        disabled={pending || favorites?.loading || Boolean(favorites?.error)}
        title={favorites?.error || label}
        onClick={click}
      >
        {pending ? "…" : selected ? "♥" : "♡"}
      </button>
      {error && <span className="favorite-error" role="alert">{error}</span>}
    </>
  );
}
