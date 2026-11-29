export function referenciaImagenValida(valor) {
  if (typeof valor !== "string" || !valor || /[\\\s]/.test(valor)) return false;
  if (valor.startsWith("/") && !valor.startsWith("//")) return true;
  try {
    const url = new URL(valor);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
  } catch {
    return false;
  }
}
