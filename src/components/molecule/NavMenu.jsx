import React from "react";
import { NavLink } from "../atomic/Link";

export function NavMenu({ user, loading, onLogout }) {
  return (
    <nav className="main-nav">
      <NavLink text="SHOP" to="/home" />
      <NavLink text="DROPS" to="/drops" />
      <NavLink text="ABOUT" to="/about" />
      <NavLink text="FAVORITOS" to="/stash" />
      {user && <span>{user.nombreUsuario}</span>}
      {user && <NavLink text="Mis direcciones" to="/direcciones" />}
      {user?.rol === "Administrador" && <NavLink text="ADMIN" to="/admin" />}
      {user && <button type="button" className="auth-tab" onClick={onLogout}>Cerrar sesión</button>}
      {!user && !loading && <NavLink text="LOGIN" to="/login" />}
    </nav>
  );
}
