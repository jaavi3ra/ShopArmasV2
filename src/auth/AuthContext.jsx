import React, { createContext, useContext, useEffect, useState } from "react";
import { sessionRejectedEvent, sessionTokenKey } from "../services/apiClient";
import { iniciarSesion, obtenerPerfil, registrarUsuario } from "../services/auth";

const AuthContext = createContext(null);
const expiredMessage = "La sesión expiró o ya no es válida. Inicia sesión nuevamente.";

function emptySession(message = "") {
  return { token: null, user: null, loading: false, message, restoreError: "" };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => ({
    ...emptySession(),
    loading: Boolean(sessionStorage.getItem(sessionTokenKey)),
  }));
  const [restoreAttempt, setRestoreAttempt] = useState(0);

  useEffect(() => {
    function rejectSession({ detail: token }) {
      if (sessionStorage.getItem(sessionTokenKey) !== token) return;

      sessionStorage.removeItem(sessionTokenKey);
      setSession(emptySession(expiredMessage));
    }

    window.addEventListener(sessionRejectedEvent, rejectSession);
    return () => window.removeEventListener(sessionRejectedEvent, rejectSession);
  }, []);

  useEffect(() => {
    const token = sessionStorage.getItem(sessionTokenKey);
    if (!token) return;

    const controller = new AbortController();
    obtenerPerfil({ token, signal: controller.signal })
      .then((user) => {
        if (!controller.signal.aborted && sessionStorage.getItem(sessionTokenKey) === token) {
          setSession({ ...emptySession(), token, user });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || sessionStorage.getItem(sessionTokenKey) !== token) return;

        setSession({
          ...emptySession(),
          token,
          restoreError: error.status === 403
            ? "Tu cuenta no tiene permisos para consultar el perfil."
            : "No se pudo recuperar la sesión.",
        });
      });

    return () => controller.abort();
  }, [restoreAttempt]);

  function retryRestore() {
    setSession({ ...emptySession(), loading: true });
    setRestoreAttempt((attempt) => attempt + 1);
  }

  async function login(correo, contrasena) {
    const { accessToken, tokenType } = await iniciarSesion(correo, contrasena);
    if (!accessToken || tokenType !== "Bearer") {
      throw new Error("La respuesta de inicio de sesión no incluye un token válido.");
    }

    const user = await obtenerPerfil({ token: accessToken });
    sessionStorage.setItem(sessionTokenKey, accessToken);
    setSession({ ...emptySession(), token: accessToken, user });
    return user;
  }

  function logout() {
    sessionStorage.removeItem(sessionTokenKey);
    setSession(emptySession());
  }

  return (
    <AuthContext.Provider value={{
      ...session,
      authenticated: Boolean(session.user),
      role: session.user?.rol,
      login,
      register: registrarUsuario,
      logout,
      retryRestore,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
