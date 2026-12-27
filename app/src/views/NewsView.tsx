import { useEffect, useState } from 'react';
import { hrefFor } from '../lib/router';
import { share } from '../lib/share';
import { formatDate } from '../lib/format';
import { ArrowRightIcon, CheckIcon, FlagIcon, ShareIcon } from '../components/Icons';
import { SectionHeader } from '../components/ui';

const NEWS = [
  {
    date: '27 dic 2026',
    title: 'Cuentas y publicaciones de verdad',
    text: 'Entra con Google, publica fotos, sigue a tu gente y comenta. Cada publicación se puede reportar.',
  },
  {
    date: '26 dic 2026',
    title: 'Transporte más simple',
    text: 'Una sola pantalla: el mapa, de dónde sales y a dónde vas. Las 140 rutas están en el menú de la derecha; deja presionada una para fijarla.',
  },
  {
    date: '26 dic 2026',
    title: 'Fotos en tres formatos',
    text: 'Horizontal, vertical y cuadrada. Al abrir la publicación la foto se ve completa.',
  },
  {
    date: '26 dic 2026',
    title: 'Malla se siente más red social',
    text: 'Perfiles, historias, me gusta y comentarios de muestra. Las rutas y el Marketplace pasaron al menú de herramientas.',
  },
  {
    date: '26 dic 2026',
    title: 'Mapa con calles y ¿Cómo llego?',
    text: 'Ya se ven calles, edificios y negocios. Marca de dónde sales y a dónde vas para saber qué ruta te sirve.',
  },
  {
    date: '14 dic 2026',
    title: 'Prototipo 0.1',
    text: '140 rutas de la zona, con búsqueda y guardadas. Funcionan sin conexión.',
  },
];

const UPCOMING = [
  {
    title: 'Sentido, frecuencia y horario',
    text: 'Confirmar en la calle hacia dónde va, cada cuánto y a qué hora pasa cada ruta.',
  },
  {
    title: 'Historias y grupos',
    text: 'Que cualquiera pueda subir historias y armar un grupo con sus vecinos.',
  },
];

const IDEAS = [
  {
    title: 'Mensajes',
    text: 'Conversaciones uno a uno para acordar una compra o pedir ayuda.',
  },
  {
    title: 'Marketplace local',
    text: 'Vender y comprar dentro de la zona, con vendedores verificados.',
  },
  {
    title: 'Más ciudades',
    text: 'Llevar Malla a otros lugares, con datos y temas propios de cada uno.',
  },
];

export function NewsView() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2400);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const reportText =
    'Hola, quiero reportar un cambio en las rutas de Malla (Tampico, Madero o Altamira): ';
  const reportUrl = `https://wa.me/?text=${encodeURIComponent(reportText)}`;

  const handleShare = async () => {
    const result = await share('Malla: lo que pasa cerca de ti en Tampico, Ciudad Madero y Altamira.');
    setCopied(result === 'copied');
  };

  return (
    <div className="view news-view">
      <header className="page-head">
        <h1>Novedades</h1>
      </header>

      <section>
        <SectionHeader title="Noticias" />
        <div className="news-list">
          {NEWS.map((item) => (
            <article className="news-item" key={item.title}>
              <span className="news-date">{item.date}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <NewsBlock title="Próximas actualizaciones" items={UPCOMING} />
      <NewsBlock title="Ideas" items={IDEAS} note="Todavía no tienen fecha." />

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
            Copiado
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
          El mapa y el buscador de lugares usan datos de{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>{' '}
          ; el mapa lo entrega{' '}
          <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
            OpenFreeMap
          </a>
          . Al abrirlo, ese servicio recibe tu dirección IP y la zona del mapa que estás viendo; no
          le mandamos tu nombre ni tus rutas fijadas.
        </p>
        <p>
          Ver publicaciones y usar Transporte no pide cuenta, y no hay cookies de rastreo.
          Transporte pide tu ubicación para abrir el mapa donde estás; no se guarda ni se envía. Lo
          que buscas y tus rutas fijadas se quedan en este teléfono. Las rutas funcionan sin
          conexión después de la primera visita; las calles, solo en las zonas que ya hayas visto.
        </p>
        <div className="about-links">
          <a href={hrefFor({ name: 'rules' })}>
            Reglas y privacidad <ArrowRightIcon size={15} />
          </a>
          <a href="https://rutadirecta.com/city/tampico.tamaulipas" target="_blank" rel="noreferrer">
            Ver fuente de datos <ArrowRightIcon size={15} />
          </a>
          <a href="https://github.com/osvrangel03-ranger/malla" target="_blank" rel="noreferrer">
            Ver el proyecto en GitHub <ArrowRightIcon size={15} />
          </a>
        </div>
      </section>
    </div>
  );
}

function NewsBlock({
  title,
  items,
  note,
}: {
  title: string;
  items: { title: string; text: string }[];
  note?: string;
}) {
  return (
    <section className="section">
      <SectionHeader title={title} />
      <div className="news-list">
        {items.map((item) => (
          <article className="news-item" key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
      {note ? <p className="small-muted">{note}</p> : null}
    </section>
  );
}
