import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPage, InfoSection } from '@/components/layout/InfoPage';

export const metadata: Metadata = {
  title: 'Términos de uso',
  description: 'Las condiciones para usar Kata.',
  alternates: { canonical: '/terminos' },
};

export default function TermsPage() {
  return (
    <InfoPage
      title="Términos de uso"
      intro="Al crear una cuenta en Kata aceptas estas condiciones."
      updated="27 de diciembre de 2026"
    >
      <InfoSection title="Qué es Kata">
        <p>
          Una biblioteca personal para organizar libros, películas, series y videojuegos. Es un
          proyecto personal, gratuito y sin anuncios. Kata no ofrece las obras: solo te ayuda a
          llevar la cuenta de ellas.
        </p>
      </InfoSection>
      <InfoSection title="Tu cuenta">
        <p>
          Necesitas al menos 14 años y un correo que sea tuyo. Cuida tu contraseña y no uses la
          cuenta de otra persona. Puedes dejar Kata cuando quieras y eliminar tu cuenta en Ajustes.
        </p>
      </InfoSection>
      <InfoSection title="Tu contenido">
        <p>
          Tus notas y reseñas son tuyas. Kata solo las guarda y te las muestra, a ti y a las
          aplicaciones que conectes.
        </p>
      </InfoSection>
      <InfoSection title="Lo que no se puede hacer">
        <ul>
          <li>Intentar entrar en cuentas ajenas o saltarse los límites del servicio.</li>
          <li>Extraer el catálogo de forma masiva o sobrecargar los servidores.</li>
          <li>Usar Kata para algo ilegal.</li>
        </ul>
        <p>Una cuenta que lo haga puede cerrarse.</p>
      </InfoSection>
      <InfoSection title="Asistentes de IA">
        <p>
          Claude, ChatGPT y otras aplicaciones que conectes son de terceros. Actúan en tu nombre
          sobre tu biblioteca y pueden equivocarse. Revisa sus cambios y desconéctalas si no te
          convencen.
        </p>
      </InfoSection>
      <InfoSection title="Disponibilidad">
        <p>
          Kata se ofrece tal como está. Puede fallar, cambiar o dejar de funcionar, y si algún día
          fuera a cerrar, intentaré avisar con tiempo para que exportes tus datos. Guarda una copia
          de vez en cuando. Nada de esto limita los derechos que te da la ley.
        </p>
      </InfoSection>
      <InfoSection title="Contenido de terceros">
        <p>
          Las portadas, los títulos y las marcas pertenecen a sus dueños. La información llega de
          TMDB, IGDB, Google Books y Open Library, que no avalan Kata. Dónde ver cada película o
          serie es información de JustWatch, que llega a través de TMDB.
        </p>
      </InfoSection>
      <InfoSection title="Cambios y ley aplicable">
        <p>
          Si estas condiciones cambian, la fecha de arriba lo indicará. Se aplica la ley española.
          Para cualquier duda, <Link href="/ayuda#contacto">escríbeme</Link>.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
