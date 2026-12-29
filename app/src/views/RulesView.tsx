import { hrefFor } from '../lib/router';

export function RulesView() {
  return (
    <div className="view rules-view">
      <h1 className="sr-only">Reglas y privacidad</h1>
      <section className="soon-section">
        <h2>Reglas</h2>
        <ul>
          <li>Malla es para mayores de 18 años.</li>
          <li>Publica fotos tuyas o que tengas permiso de usar.</li>
          <li>No publiques domicilios, teléfonos, placas ni fotos privadas de otras personas.</li>
          <li>Nada de acoso, amenazas, desnudos ni engaños.</li>
          <li>No te hagas pasar por otra persona, negocio o autoridad.</li>
        </ul>
        <p>
          Lo que rompa estas reglas se borra y la cuenta puede suspenderse. Para avisarnos, toca los
          tres puntos y elige Reportar. Malla no es un servicio de emergencias: si alguien está en
          peligro, llama al 911.
        </p>
      </section>
      <section className="soon-section">
        <h2>Marketplace</h2>
        <ul>
          <li>Vende solo lo que es tuyo y descríbelo como es.</li>
          <li>
            Prohibido: armas, drogas, medicinas, documentos, animales, artículos robados o piratas,
            cuentas, préstamos y servicios sexuales.
          </li>
          <li>Malla no cobra, no guarda dinero y no responde por las ventas.</li>
        </ul>
      </section>
      <section className="soon-section">
        <h2>Privacidad</h2>
        <ul>
          <li>
            Al entrar, Google nos da tu correo, tu nombre y el enlace a tu foto de Google. Se usan
            para reconocer tu cuenta; no se muestran a nadie. Google no nos da tu contraseña.
          </li>
          <li>
            Tu perfil, tus páginas, publicaciones, comentarios, artículos y lo que escribas en grupos
            es público: cualquiera puede verlo, aun sin cuenta. Tus historias, durante 24 horas.
          </li>
          <li>Nadie ve a qué le diste me gusta ni qué guardaste; solo los totales. Cuando sigues a alguien, esa cuenta recibe un aviso con tu nombre.</li>
          <li>Las páginas no muestran quién las maneja.</li>
          <li>El WhatsApp de un artículo solo lo ve quien tiene cuenta; el de una página, cualquiera.</li>
          <li>
            Tu ubicación se revisa en tu teléfono, sin guardarla ni enviarla. Solo se publica un punto
            si eliges un lugar de la lista o tocas Marcar el punto donde estoy.
          </li>
          <li>
            Los avisos del teléfono se piden directo a Malla, sin servicios de Google. Se apagan en Avisos.
          </li>
          <li>Tus WhatsApp guardados se quedan en tu teléfono hasta que los borres.</li>
          <li>Quitamos la ubicación oculta de tus fotos antes de subirlas.</li>
          <li>
            Antes de publicarse, cada foto se envía a OpenAI para detectar contenido sexual o violento.
            Va sin tu nombre ni tu cuenta. Si el revisor falla, la ve el equipo de Malla.
          </li>
          <li>Los mensajes del buzón los lee el equipo de Malla. Si eres pionero, también tu ciudad.</li>
          <li>Al tocar un lugar o un WhatsApp sales de Malla y aplican las reglas de esa app.</li>
          <li>
            Si una cuenta suspendida se borra, guardamos una huella cifrada de su correo, no el correo,
            para que no vuelva a entrar.
          </li>
          <li>No vendemos tus datos ni usamos rastreadores de publicidad.</li>
          <li>
            Los datos se guardan con Supabase, un proveedor externo, que puede tenerlos fuera de México.
          </li>
        </ul>
        <p>
          Puedes corregir tus datos o borrar tu cuenta con todo lo que publicaste desde{' '}
          <a href={hrefFor({ name: 'edit' })}>Editar perfil</a>.
        </p>
      </section>
    </div>
  );
}
