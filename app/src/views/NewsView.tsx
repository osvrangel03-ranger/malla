import { useEffect, useState } from 'react';
import { formatDate } from '../lib/format';
import { hrefFor } from '../lib/router';
import { ArrowRightIcon, CheckIcon, FlagIcon, ShareIcon } from '../components/Icons';
import { SectionHeader } from '../components/ui';

const ROADMAP = [
  {
    title: 'Marketplace local',
    phase: 'Fase 2',
    text: 'Vender y comprar dentro de la zona, con verificación de vendedor. Se activa cuando haya comunidad y presupuesto.',
  },
  {
    title: 'Mensajes',
    phase: 'Fase 2',
    text: 'Conversaciones 1:1 para acordar una compra o pedir ayuda. Sin feed algorítmico.',
  },
  {
    title: 'Verificación por teléfono',
    phase: 'Fase 2',
    text: 'Una cuenta por persona para poder confiar en quien vende. No se activa en la fase de rutas.',
  },
  {
    title: 'Más zonas',
    phase: 'Fase 3',
    text: 'Llevar el mismo modelo a otras ciudades, con datos y temas propios de cada lugar.',
  },
];

export function NewsView() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2400);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const shareUrl = `${window.location.origin}${window.location.pathname}`;
  const reportText =
    'Hola, quiero reportar un cambio en las rutas de Malla (Tampico, Madero o Altamira): ';
  const reportUrl = `https://wa.me/?text=${encodeURIComponent(reportText)}`;

  const handleShare = async () => {
    const data = {
      title: 'Malla - Rutas de la zona',
      text: 'Las rutas de Tampico, Ciudad Madero y Altamira. Sin cuentas y sin anuncios.',
      url: shareUrl,
    };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="view news-view">
      <header className="page-head">
        <h1>Novedades</h1>
        <p>Lo que cambió y lo que sigue.</p>
      </header>

      <section className="section">
        <SectionHeader title="Ahora" />
        <div className="news-list">
          <article className="news-item">
            <span className="news-date">26 dic 2026</span>
            <h3>Mapa con calles y ¿Cómo llego?</h3>
            <p>
              Ya se ven calles, edificios y negocios. Marca de dónde sales y a dónde vas para saber
              qué ruta te sirve, en qué calle subirte y en cuál bajarte.
            </p>
          </article>
          <article className="news-item">
            <span className="news-date">14 dic 2026</span>
            <h3>Prototipo 0.1</h3>
            <p>
              140 rutas de la zona, búsqueda, guardadas y funcionamiento sin conexión. Los datos
              vienen de Rutadirecta y están marcados como “en revisión”.
            </p>
          </article>
          <article className="news-item">
            <span className="news-date">Próximo</span>
            <h3>Sentido, frecuencia y horario</h3>
            <p>
              Confirmar en campo hacia dónde va, cada cuánto y a qué hora pasa cada ruta. La tarifa se queda
              fuera por ahora: cambia según la ruta y la zona, y no queremos publicar un
              precio que no se cumpla.
            </p>
          </article>
        </div>
      </section>

      <section className="section">
        <SectionHeader title="Después" />
        <div className="roadmap-list">
          {ROADMAP.map((item) => (
            <article className="roadmap-row" key={item.title}>
              <span className="roadmap-phase">{item.phase}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="small-muted">
          No son botones muertos ni promesas con fecha. Se construyen cuando la fase de rutas
          tenga comunidad y financiamiento.
        </p>
      </section>

      <section className="section">
        <SectionHeader title="Ayuda" />
        <div className="action-row">
          <button type="button" className="button button-primary" onClick={handleShare}>
            <ShareIcon size={18} />
            Compartir
          </button>
          <a className="button button-outline" href={reportUrl} target="_blank" rel="noreferrer">
            <FlagIcon size={18} />
            Reportar
          </a>
        </div>
        {copied ? (
          <p className="share-toast" role="status">
            <CheckIcon size={16} />
            Enlace copiado
          </p>
        ) : null}
      </section>

      <section className="section">
        <SectionHeader title="Acerca de" />
        <p>
          Malla no es una app oficial del transporte público ni de ningún ayuntamiento. Los
          datos se extrajeron de{' '}
          <a href="https://rutadirecta.com/city/tampico.tamaulipas" target="_blank" rel="noreferrer">
            Rutadirecta
          </a>{' '}
          el {formatDate('2026-12-14')}. La fuente solo publica el recorrido; el
          sentido, la frecuencia y los horarios están en revisión.
        </p>
        <p>
          El mapa de calles es de{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>{' '}
          y lo entrega{' '}
          <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
            OpenFreeMap
          </a>
          . Al abrirlo, ese servicio recibe tu dirección IP y la zona del mapa que estás viendo; no
          le mandamos tu nombre ni tus rutas guardadas.
        </p>
        <p>
          No pedimos cuenta, no usamos cookies de rastreo y no guardamos tu ubicación. Las
          rutas guardadas viven en este navegador. Las rutas funcionan sin conexión después de
          la primera visita; las calles, solo en las zonas que ya hayas visto.
        </p>
        <div className="about-links">
          <a href="https://rutadirecta.com/city/tampico.tamaulipas" target="_blank" rel="noreferrer">
            Ver fuente de datos <ArrowRightIcon size={15} />
          </a>
          <a href="https://github.com/osvrangel03-ranger/malla" target="_blank" rel="noreferrer">
            Ver el proyecto en GitHub <ArrowRightIcon size={15} />
          </a>
          <a href={hrefFor({ name: 'routes' })}>
            Volver a las rutas <ArrowRightIcon size={15} />
          </a>
        </div>
      </section>
    </div>
  );
}
