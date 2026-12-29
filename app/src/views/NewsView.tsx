import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { hrefFor } from '../lib/router';
import { share } from '../lib/share';
import { formatDate } from '../lib/format';
import { ArrowRightIcon, CheckIcon, ChevronRightIcon, InboxIcon, ShareIcon } from '../components/Icons';
import { SectionHeader } from '../components/ui';

type Item = { title: string; text: string; date?: string };

const NEWS: Item[] = [
  {
    date: '29 dic 2026',
    title: 'Avisos y WhatsApp directo',
    text: 'La campanita te dice quién te sigue, quién comentó y cuántos me gusta llevas. En el teléfono llegan cada rato y, si son muchos, en un solo aviso. Para vender ahora se pide WhatsApp, y las páginas tienen botón de Enviar mensaje.',
  },
  {
    date: '29 dic 2026',
    title: 'Malla te avisa cuando hay versión nueva',
    text: 'Cuando salga una versión, verás un botón para descargarla. Se instala encima y tu cuenta se queda igual.',
  },
  {
    date: '29 dic 2026',
    title: 'Fotos revisadas',
    text: 'Cada foto nueva pasa por un filtro de contenido sexual y violento antes de publicarse. El detalle está en Reglas y privacidad.',
  },
  {
    date: '29 dic 2026',
    title: 'Rutas al nuevo Hospital del ISSSTE',
    text: 'La 24 y la 4 ya muestran su recorrido por Av. Las Torres. Circuito Norte, Aviación y Águila Echeverría traen un aviso con lo que cambió y el enlace a la nota.',
  },
  {
    date: '29 dic 2026',
    title: 'Tu @ es solo tuyo',
    text: 'El usuario se elige una vez y ya no cambia. Tu nombre sí lo puedes cambiar, y si tienes el verificado lo conservas. También hay freno a los textos repetidos.',
  },
  {
    date: '28 dic 2026',
    title: 'Un buscador que te entiende',
    text: 'Toca la lupa para encontrar personas, publicaciones, artículos, rutas y lugares, aunque lo escribas con errores. En Rutas Públicas también puedes buscar por calle, negocio o colonia.',
  },
  {
    date: '28 dic 2026',
    title: 'La casita al centro',
    text: 'Al abrir Malla ves a tu gente. En el ojo está lo más movido de tu zona que todavía no sigues.',
  },
  {
    date: '28 dic 2026',
    title: 'Páginas, grupos y Marketplace',
    text: 'Abre la página de tu negocio o tu colonia, arma un grupo con tus vecinos y vende lo que ya no usas. Todo se crea desde tu perfil.',
  },
  {
    date: '28 dic 2026',
    title: 'Historias de todos',
    text: 'Sube una foto que dura 24 horas. Toca para avanzar, deja presionado para pausar y jala hacia abajo para salir.',
  },
  {
    date: '28 dic 2026',
    title: 'Pioneros',
    text: 'Malla ya sabe si estás en la zona. Si vives en otra ciudad, puedes ser quien la abra ahí.',
  },
  {
    date: '27 dic 2026',
    title: 'Cuentas y publicaciones de verdad',
    text: 'Entra con Google, publica fotos, sigue a tu gente y comenta. Cada publicación se puede reportar.',
  },
  {
    date: '26 dic 2026',
    title: 'Las rutas, más simples',
    text: 'Una sola pantalla: el mapa, de dónde sales y a dónde vas. Las 140 rutas están en el menú de la derecha; deja presionada una para fijarla.',
  },
];

const UPCOMING: Item[] = [
  {
    title: 'Sentido, frecuencia y horario',
    text: 'Confirmar en la calle hacia dónde va, cada cuánto y a qué hora pasa cada ruta.',
  },
  {
    title: 'La segunda ciudad',
    text: 'Abrir Malla donde haya pioneros, con sus propias rutas, grupos y Marketplace.',
  },
];

const GUIDES: { title: string; steps: ReactNode[] }[] = [
  {
    title: 'Publicar una foto',
    steps: [
      'Entra a tu perfil y toca Crear.',
      'Elige Publicación y luego tu foto.',
      'Escribe algo si quieres. El lugar es opcional: quien lo toque lo abre en Google Maps.',
    ],
  },
  {
    title: 'Subir una historia',
    steps: [
      'En la casita, toca Tu historia. También está en Crear, dentro de tu perfil.',
      'Elige la foto y ponle un texto corto.',
      'Se borra sola en 24 horas.',
    ],
  },
  {
    title: 'Encontrar tu ruta',
    steps: [
      'Abre el menú de arriba a la izquierda y entra a Rutas Públicas.',
      'Di de dónde sales y a dónde vas.',
      'Escoge una ruta para ver por qué calles pasa. Aquí te subes y te bajas donde quieras.',
    ],
  },
  {
    title: 'Vender en Marketplace',
    steps: [
      'Entra a Marketplace desde el menú y toca Vender.',
      'Agrega hasta 4 fotos, precio y colonia. Nunca pongas tu dirección.',
      'Pon tu WhatsApp: el botón Enviar mensaje les abre el chat contigo. Se queda guardado para la próxima y lo puedes borrar.',
      'Cuando lo entregues, márcalo como vendido.',
    ],
  },
  {
    title: 'Abrir una página',
    steps: [
      'En tu perfil toca Crear y elige Página.',
      'Ponle foto, dirección y WhatsApp para que te encuentren.',
      'La manejas desde Tus páginas, en el menú. Nadie ve quién está detrás.',
    ],
  },
  {
    title: 'Armar un grupo',
    steps: [
      'Abre Grupos en el menú y toca Crear grupo.',
      'Comparte el nombre con tus vecinos para que lo busquen y se unan.',
      'Tú puedes borrar lo que no vaya con el grupo.',
    ],
  },
];

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  {
    question: '¿Por qué nace Malla?',
    answer:
      'Porque las redes grandes te enseñan lo que les conviene y casi nada de lo que pasa en tu calle. Malla quiere volver a lo sencillo: conocer gente cercana y resolver cosas de tu ciudad.',
  },
  {
    question: '¿Cuánto cuesta?',
    answer: 'Nada. No hay anuncios ni publicaciones pagadas, y no vendemos tus datos.',
  },
  {
    question: '¿En qué orden veo las publicaciones?',
    answer:
      'En la casita, de la más nueva a la más vieja. En el ojo sale primero lo que más gusta y se comenta en la zona, y con los días va bajando. Es igual para todos y nadie paga por salir primero.',
  },
  {
    question: '¿Qué diferencia hay entre el ojo y la casita?',
    answer: 'En la casita ves a quien sigues, tus grupos y lo tuyo. En el ojo, lo de tu zona que todavía no sigues.',
  },
  {
    question: '¿Para qué quieren mi ubicación?',
    answer:
      'Para saber si estás en la zona y para abrir el mapa donde estás. Se revisa en tu teléfono; no la guardamos ni la enviamos.',
  },
  {
    question: '¿Qué significa la palomita junto a un nombre?',
    answer:
      'Que Malla confirmó que esa página o persona es quien dice ser. No se compra: se pide por el buzón.',
  },
  {
    question: '¿Puedo mandar mensajes a otras personas?',
    answer:
      'No, y es a propósito: Malla no quiere ser otro WhatsApp. El buzón es solo para hablar con el equipo de Malla.',
  },
  {
    question: '¿Malla responde por lo que se vende?',
    answer:
      'No. Malla no cobra ni participa en las ventas. Reúnete en un lugar público, revisa el artículo y no mandes dinero por adelantado.',
  },
  {
    question: '¿Las rutas son oficiales?',
    answer:
      'No. Son recorridos en revisión: pueden cambiar, y todavía no hay horarios ni tarifas confirmadas. Si ves un error, escríbenos.',
  },
  {
    question: '¿Cómo reporto algo?',
    answer: 'Toca los tres puntos de la publicación, comentario, artículo o perfil y elige Reportar. Lo revisa una persona.',
  },
  {
    question: '¿Cómo borro mi cuenta?',
    answer: 'En tu perfil, toca Editar perfil y baja hasta Borrar mi cuenta. Se va todo lo que publicaste.',
  },
];

const TABS = [
  { id: undefined, label: 'Novedades' },
  { id: 'guias', label: 'Guías' },
  { id: 'preguntas', label: 'Preguntas' },
];

export function NewsView({ tab }: { tab?: string }) {
  const active = TABS.some((item) => item.id === tab) ? tab : undefined;
  return (
    <div className="news-view">
      <h1 className="sr-only">Notas de la app</h1>
      <nav className="tabs" aria-label="Secciones">
        {TABS.map(({ id, label }) => (
          <a
            key={label}
            className={id === active ? 'is-active' : ''}
            aria-current={id === active ? 'page' : undefined}
            // Cambiar de sección no llena el botón "atrás".
            onClick={(event) => {
              event.preventDefault();
              window.location.replace(hrefFor({ name: 'news', id }));
            }}
            href={hrefFor({ name: 'news', id })}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="view">
        {active === 'guias' ? <Guides /> : active === 'preguntas' ? <Questions /> : <News />}
        <a className="help-link" href={hrefFor({ name: 'inbox' })}>
          <InboxIcon size={24} />
          <span>
            <strong>Escribir a Malla</strong>
            <small>Dudas, ideas o una ruta que cambió</small>
          </span>
          <ChevronRightIcon size={18} />
        </a>
      </div>
    </div>
  );
}

function Guides() {
  return (
    <div className="fold-list">
      {GUIDES.map(({ title, steps }, position) => (
        <details key={title} open={position === 0}>
          <summary>
            {title}
            <ChevronRightIcon size={18} />
          </summary>
          <ol>
            {steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </details>
      ))}
    </div>
  );
}

function Questions() {
  return (
    <div className="fold-list">
      {QUESTIONS.map(({ question, answer }, position) => (
        <details key={question} open={position === 0}>
          <summary>
            {question}
            <ChevronRightIcon size={18} />
          </summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  );
}

function News() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2400);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleShare = async () => {
    const result = await share('Malla: lo que pasa cerca de ti en Tampico, Ciudad Madero y Altamira.');
    setCopied(result === 'copied');
  };

  return (
    <>
      <NewsBlock title="Lo nuevo" items={NEWS} />
      <NewsBlock title="Lo que sigue" items={UPCOMING} />

      <section className="section">
        <button type="button" className="button button-primary button-wide" onClick={handleShare}>
          <ShareIcon size={18} />
          Invitar a alguien
        </button>
        {copied ? (
          <p className="share-toast" role="status">
            <CheckIcon size={16} />
            Copiado
          </p>
        ) : null}
      </section>

      <section className="section about">
        <SectionHeader title="Acerca de" />
        <p>
          Malla no es una app oficial del transporte público ni de ningún ayuntamiento. Los datos de
          las rutas se extrajeron de{' '}
          <a href="https://rutadirecta.com/city/tampico.tamaulipas" target="_blank" rel="noreferrer">
            Rutadirecta
          </a>{' '}
          el {formatDate('2026-12-14')}. La fuente solo publica el recorrido; el sentido, la frecuencia
          y los horarios están en revisión.
        </p>
        <p>
          El mapa y el buscador de lugares usan datos de{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>
          ; el mapa lo entrega{' '}
          <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
            OpenFreeMap
          </a>
          . Al abrirlo, ese servicio recibe tu dirección IP y la zona del mapa que estás viendo; no le
          mandamos tu nombre ni tus rutas fijadas. El buscador de lugares viene dentro
          de la app: lo que escribes ahí no sale de tu teléfono.
        </p>
        <div className="about-links">
          <a href={hrefFor({ name: 'rules' })}>
            Reglas y privacidad <ArrowRightIcon size={15} />
          </a>
          <a href="https://github.com/osvrangel03-ranger/malla" target="_blank" rel="noreferrer">
            Ver el proyecto en GitHub <ArrowRightIcon size={15} />
          </a>
        </div>
      </section>
    </>
  );
}

function NewsBlock({ title, items }: { title: string; items: Item[] }) {
  return (
    <section className="section">
      <SectionHeader title={title} />
      <div className="news-list">
        {items.map((item) => (
          <article className="news-item" key={item.title}>
            {item.date ? <span className="news-date">{item.date}</span> : null}
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
