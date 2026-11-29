import React, { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { LoginTemplate } from "../components/template/LoginTemplate";
import { RegisterTemplate } from "../components/template/RegisterTemplate";
import { validarCorreo } from "../utils/validacion";

const emptyFields = { name: "", email: "", password: "", confirmPassword: "" };

export function Login() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const submitting = useRef(false);
  const [activeTab, setActiveTab] = useState("login");
  const [fields, setFields] = useState(emptyFields);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [pending, setPending] = useState(false);
  const registered = activeTab === "register";

  function changeTab(tab) {
    if (submitting.current || tab === activeTab) return;
    setActiveTab(tab);
    setFields(emptyFields);
    setErrors({});
    setMessage(null);
  }

  function update(field) {
    return (event) => {
      const value = event.target.value;
      setFields((current) => ({ ...current, [field]: value }));
    };
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;

    const { password, confirmPassword } = fields;
    const email = fields.email.trim();
    const name = fields.name.trim();
    const validation = {};

    if (!validarCorreo(email) || email.length > 254) validation.email = "Ingresa un correo válido.";
    if (!password.trim() || password.length > 128) validation.password = "Ingresa una contraseña válida.";
    if (registered) {
      if (!name || name.length > 80) validation.name = "Ingresa un nombre de hasta 80 caracteres.";
      if (password.length < 8 || password.length > 128) {
        validation.password = "La contraseña debe tener entre 8 y 128 caracteres.";
      }
      if (!confirmPassword || confirmPassword !== password) {
        validation.confirmPassword = "Las contraseñas deben coincidir.";
      }
    }

    setErrors(validation);
    setMessage({});
    if (Object.keys(validation).length) return;

    submitting.current = true;
    setPending(true);
    try {
      if (registered) {
        await auth.register(name, email, password);
        setActiveTab("login");
        setFields({ ...emptyFields, email });
        setMessage({ text: "Cuenta creada. Ya puedes iniciar sesión." });
      } else {
        const user = await auth.login(email, password);
        const from = location.state?.from;
        const mayReturn = from && (from.pathname !== "/admin" || user.rol === "Administrador");
        navigate(mayReturn ? from : user.rol === "Administrador" ? "/admin" : "/home", {
          replace: true,
        });
      }
    } catch (error) {
      let text = "No se pudo conectar con el servicio. Intenta nuevamente.";
      if (error.status === 400) {
        text = registered
          ? "No se pudo crear la cuenta. Revisa los datos y si el correo ya está registrado."
          : "Revisa el correo y la contraseña.";
      } else if (error.status === 401) {
        text = "Correo o contraseña incorrectos, o cuenta inactiva.";
      } else if (error.status === 403) {
        text = "Tu cuenta no tiene permisos para realizar esta operación.";
      }
      setFields((current) => ({ ...current, password: "", confirmPassword: "" }));
      setMessage({ text, error: true });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  if (auth.loading) return <p role="status">Restaurando sesión…</p>;

  const Template = registered ? RegisterTemplate : LoginTemplate;
  return (
    <Template
      {...fields}
      nameError={errors.name}
      emailError={errors.email}
      passwordError={errors.password}
      confirmPasswordError={errors.confirmPassword}
      onNameChange={update("name")}
      onEmailChange={update("email")}
      onPasswordChange={update("password")}
      onConfirmPasswordChange={update("confirmPassword")}
      onSubmit={submit}
      onTabChange={changeTab}
      pending={pending}
      message={message?.text ?? (registered ? "" : auth.message)}
      messageError={message?.error ?? Boolean(auth.message && message === null)}
    />
  );
}
