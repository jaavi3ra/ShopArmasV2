
import { useEffect, useState } from "react";

import "./App.css";
import "./styles/global.css";

import { Header } from "./components/organism/header";
import { Footer } from "./components/organism/footer";

import { Routes, Route } from "react-router-dom";
import { About } from "./pages/about";
import { Home } from "./pages/home";
import { Login } from "./pages/login";
import { Stash } from "./pages/stash";
import { Direcciones } from "./pages/direcciones";
import { DetalleCompraPage, MisComprasPage } from "./pages/misCompras";
import { Product } from "./pages/product";
import { Admin } from './pages/admin';
import { agregarProductoAlCarrito, cargarCarrito } from "./data/carrito";
import { Cart } from "./pages/cart";
import { Checkout } from "./pages/checkout";
import { AuthProvider } from "./auth/AuthContext";
import { RequireAuth } from "./auth/RequireAuth";
import { FavoritesProvider } from "./favorites/FavoritesContext";

function ShopRoutes() {
  const [carrito, setCarrito] = useState(cargarCarrito);
  useEffect(() => {
    localStorage.setItem("carrito", JSON.stringify(carrito));
  }, [carrito]);
  function agregarAlCarrito(producto) {
    setCarrito((actual) => agregarProductoAlCarrito(actual, producto));
  }

  return (
    <>
      <div>
        <Header cantidadCarrito={carrito.reduce(
            (total, producto) => total + producto.quantity,
            0
          )}/>
        <Routes>
          <Route path="/" element={
              <Home agregarAlCarrito={agregarAlCarrito} carrito={carrito}/>
            }/>
          <Route path="/home" element={
              <Home agregarAlCarrito={agregarAlCarrito} carrito={carrito}/>
            }/>
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route path="/stash" element={<Stash agregarAlCarrito={agregarAlCarrito} />} />
            <Route path="/direcciones" element={<Direcciones />} />
            <Route path="/mis-compras" element={<MisComprasPage />} />
            <Route path="/mis-compras/:idVenta" element={<DetalleCompraPage />} />
            <Route path="/checkout" element={<Checkout carrito={carrito} setCarrito={setCarrito} />} />
          </Route>
          <Route path="/cart" element={
              <Cart carrito={carrito} setCarrito={setCarrito}/>
            }/>
          <Route path="/product/:id" element={<Product agregarAlCarrito={agregarAlCarrito} />}/>
          <Route element={<RequireAuth role="Administrador" />}>
            <Route path="/admin" element={<Admin />} />
          </Route>
        </Routes>
        <main className="main-content"></main>
        <Footer />
      </div>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <FavoritesProvider>
        <ShopRoutes />
      </FavoritesProvider>
    </AuthProvider>
  );
}
