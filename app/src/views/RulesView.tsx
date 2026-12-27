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
          <li>Nada de acoso, amenazas, desnudos, engaños ni ventas ilegales.</li>
          <li>No te hagas pasar por otra persona, negocio o autoridad.</li>
        </ul>
        <p>
          Lo que rompa estas reglas se borra y la cuenta puede suspenderse. Para avisarnos, usa la
          bandera que aparece en cada publicación y comentario. Malla no es un servicio de
          emergencias: si alguien está en peligro, llama al 911.
        </p>
      </section>
      <section className="soon-section">
        <h2>Privacidad</h2>
        <ul>
          <li>
            Al entrar, Google nos da tu correo, tu nombre y el enlace a tu foto de Google. Se usan
            para reconocer tu cuenta; no se muestran a nadie. Google no nos da tu contraseña.
          </li>
          <li>
            Tu usuario, nombre, texto de perfil, fotos, comentarios y cuántas cuentas sigues son
            públicos: cualquiera puede verlos, aun sin cuenta.
          </li>
          <li>Nadie ve a qué le diste me gusta ni a quién sigues; solo los totales.</li>
          <li>Quitamos la ubicación oculta de tus fotos antes de subirlas.</li>
          <li>Tu ubicación en Transporte no se guarda ni se envía a Malla.</li>
          <li>No vendemos tus datos ni usamos rastreadores de publicidad.</li>
          <li>Los datos se guardan con Supabase, un proveedor externo, que puede tenerlos fuera de México.</li>
        </ul>
        <p>
          Puedes corregir tus datos o borrar tu cuenta con todo lo que publicaste desde{' '}
          <a href={hrefFor({ name: 'edit' })}>Editar perfil</a>.
        </p>
      </section>
    </div>
  );
}
