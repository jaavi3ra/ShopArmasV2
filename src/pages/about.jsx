import sanAndreas from "../assets/about-san-andreas.png";
import "../styles/pages/aboutPage.css";

export function About() {
  return (
    <main className="about-page">
      <h1>Acerca de ShopArmas</h1>
      <p>ShopArmas, también conocida como Grove Market, es una tienda ficticia inspirada en Grand Theft Auto. En el catálogo puedes explorar artículos del juego, comparar sus estadísticas y guardar tus favoritos.</p>
      <p>Las compras de esta tienda son simuladas y usan el saldo virtual de tu cuenta.</p>
      <img className="about-image" src={sanAndreas} alt="Ilustración de tres personas junto a un Tornado en San Andreas" />
    </main>
  );
}
