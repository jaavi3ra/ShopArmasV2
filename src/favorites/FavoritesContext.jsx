import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { agregarFavorito, eliminarFavorito, listarFavoritos } from "../services/favoritos";

const FavoritesContext = createContext(null);
const empty = new Map();

function loadError(error) {
  return error.status === 403
    ? "No tienes permisos para consultar favoritos."
    : "No se pudieron cargar los favoritos.";
}

export function FavoritesProvider({ children }) {
  const auth = useAuth();
  const userId = auth.user?.idUsuario;
  const token = auth.token;
  const session = useMemo(() => userId && token
    ? { userId, token, initial: null, pending: new Set() }
    : null, [userId, token]);
  const [store, setStore] = useState(null);
  const current = session && store?.session === session ? store : null;

  useEffect(() => {
    if (!session) {
      setStore(null);
      return;
    }

    // Reuse the request when StrictMode replays the subscription.
    session.initial ??= listarFavoritos(session.token);
    let active = true;
    session.initial.then(
      (items) => {
        if (active) setStore({
          session,
          items: new Map(items.map((item) => [item.idProducto, item])),
          errors: new Map(),
          error: "",
        });
      },
      (error) => {
        if (active && error.status !== 401) {
          setStore({ session, items: empty, errors: empty, error: loadError(error) });
        }
      },
    );
    return () => { active = false; };
  }, [session]);

  async function toggle(idProducto) {
    if (!current || current.error || !Number.isInteger(idProducto) || idProducto <= 0 ||
        session.pending.has(idProducto)) return;

    const previous = current.items.get(idProducto);
    session.pending.add(idProducto);

    function update(setEntry, message = "") {
      setStore((latest) => {
        if (latest?.session !== session) return latest;

        const items = new Map(latest.items);
        const errors = new Map(latest.errors);
        setEntry(items);
        if (message) errors.set(idProducto, message);
        else errors.delete(idProducto);
        return { ...latest, items, errors };
      });
    }

    update((items) => {
      if (previous) items.delete(idProducto);
      else items.set(idProducto, { idProducto, idUsuario: session.userId, fechaAgregado: null });
    });

    try {
      if (previous) {
        await eliminarFavorito(session.userId, idProducto, session.token);
        session.pending.delete(idProducto);
        update(() => {});
      } else {
        const item = await agregarFavorito(idProducto, session.token);
        session.pending.delete(idProducto);
        update((items) => items.set(idProducto, item));
      }
    } catch (error) {
      session.pending.delete(idProducto);
      const message = error.status === 403
        ? "No tienes permisos para cambiar este favorito."
        : "No se pudo actualizar el favorito. Intenta nuevamente.";
      update((items) => {
        if (previous) items.set(idProducto, previous);
        else items.delete(idProducto);
      }, error.status === 401 ? "" : message);
    }
  }

  return (
    <FavoritesContext.Provider value={{
      authenticated: Boolean(session),
      loading: auth.loading || Boolean(session && !current),
      error: current?.error ?? "",
      items: current?.items ?? empty,
      errors: current?.errors ?? empty,
      isPending: (id) => session?.pending.has(id) ?? false,
      toggle,
    }}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  return useContext(FavoritesContext);
}
