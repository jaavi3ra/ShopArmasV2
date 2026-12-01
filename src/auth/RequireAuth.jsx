import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export function RequireAuth({ role }) {
  const location = useLocation();
  const auth = useAuth();

  if (auth.loading) return <p role="status">Restaurando sesión…</p>;

  if (auth.restoreError) {
    return (
      <section>
        <p role="alert">{auth.restoreError}</p>
        <button type="button" onClick={auth.retryRestore}>Reintentar</button>
        <button type="button" onClick={auth.logout}>Cerrar sesión</button>
      </section>
    );
  }

  if (!auth.authenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (role && auth.role !== role) return <p role="alert">No tienes permisos para acceder a esta página.</p>;

  return <Outlet />;
}
