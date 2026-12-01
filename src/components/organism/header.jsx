import React, { useLayoutEffect, useRef } from "react";
import "../../styles/organism/header.css";
import { BalanceInfo } from "../molecule/BalanceInfo";
import { Divider } from "../atomic/Divider";
import { StashInfo } from "../molecule/Stash";
import { NavMenu } from "../molecule/NavMenu";
import { useAuth } from "../../auth/AuthContext";
import { useNavigate } from "react-router-dom";

export function Header({ cantidadCarrito }) {
  const headerRef = useRef(null);
  const auth = useAuth();
  const navigate = useNavigate();

  function logout() {
    auth.logout();
    navigate("/home", { replace: true });
  }

  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const estilos = document.documentElement.style;
    let frame;
    const actualizarAltura = () => {
      const altura = `${header.getBoundingClientRect().height}px`;
      if (estilos.getPropertyValue("--header-height") !== altura) {
        estilos.setProperty("--header-height", altura);
      }
    };

    actualizarAltura();

    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(actualizarAltura);
    });
    observer.observe(header);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.documentElement.style.removeProperty("--header-height");
    };
  }, []);

  return (
    <>
      <header ref={headerRef}>
        <section className="header-logo">
          GROVE MARKET
        </section>

        <NavMenu user={auth?.user} loading={auth?.loading} onLogout={logout} />

        <section className="header-actions">
          {auth?.user && (
            <>
              <BalanceInfo balance={Number(auth.user.saldo).toLocaleString("es-CL")} />
              <Divider orientation="vertical" />
            </>
          )}
          <StashInfo quantity={cantidadCarrito} />
        </section>
      </header>

      <div className="header-spacer" aria-hidden="true" />
    </>
  );
}
