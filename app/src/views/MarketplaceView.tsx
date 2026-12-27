export function MarketplaceView() {
  return (
    <div className="view">
      <header className="page-head">
        <h1>Marketplace</h1>
        <p>Comprar y vender cerca de casa.</p>
      </header>
      <section className="soon-section">
        <span className="status-chip">En proceso</span>
        <p className="soon-body">
          Comprar cerca de casa solo sirve si puedes confiar en quien vende. Primero identidad y
          reputación; después las publicaciones.
        </p>
        <p className="soon-label">Qué falta</p>
        <ul className="soon-list">
          <li>Verificación de vendedores</li>
          <li>Mensajes y reputación</li>
          <li>Reglas de publicación</li>
        </ul>
      </section>
    </div>
  );
}
