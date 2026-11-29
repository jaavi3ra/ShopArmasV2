import { request } from "./apiClient.js";

export function iniciarSesion(correo, contrasena) {
  return request("/api/v1/login", { method: "POST", body: { correo, contrasena } });
}

export function registrarUsuario(nombreUsuario, correo, contrasena) {
  return request("/api/v1/registro", {
    method: "POST",
    accept: "application/hal+json",
    body: { nombreUsuario, correo, contrasena },
  });
}

export async function obtenerPerfil({ token, signal } = {}) {
  const profile = await request("/api/v1/usuario/me", { authenticated: true, token, signal });
  if (!Number.isInteger(profile?.idUsuario) ||
      typeof profile.nombreUsuario !== "string" ||
      !["Usuario", "Administrador"].includes(profile.rol)) {
    throw new Error("El servicio devolvió un perfil inválido.");
  }
  return profile;
}
