import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPage, InfoSection } from '@/components/layout/InfoPage';
import { mcpPublic } from '@/lib/mcp/config';

export const metadata: Metadata = {
  title: 'Ayuda',
  description: 'Cómo guardar títulos, importar tu biblioteca, recuperar tu cuenta y contactar.',
  alternates: { canonical: '/ayuda' },
};

export default function HelpPage() {
  return (
    <InfoPage title="Ayuda" intro="Lo que más se pregunta sobre Kata y cómo contactar.">
      {mcpPublic() && (
        <InfoSection title="Usar Kata con Claude o ChatGPT">
          <p>
            Tu asistente puede recomendarte según tus notas y guardar títulos por ti.{' '}
            <Link href="/ayuda/conectar">Mira cómo conectarlo</Link>.
          </p>
        </InfoSection>
      )}
      <InfoSection title="Guardar y organizar">
        <p>
          Entra en Buscar, escribe un título y tócalo para guardarlo. Puedes marcarlo como
          pendiente, en curso o completado (las películas, solo vistas o sin ver), ponerle nota y
          escribir una reseña. Para cambiarlo después, pulsa Editar en tu biblioteca.
        </p>
        <p>
          Las colecciones sirven para agrupar títulos a tu manera. Créalas en Biblioteca y añade
          títulos desde Editar.
        </p>
      </InfoSection>
      <InfoSection title="Llevarte tus datos o traerlos">
        <p>
          En Perfil → Ajustes puedes descargar una copia de tu biblioteca, con tus notas y
          colecciones, y restaurarla en el mismo sitio.
        </p>
      </InfoSection>
      <InfoSection title="No puedo entrar">
        <p>
          <Link href="/forgot-password">Pide un enlace para cambiar la contraseña</Link> y ábrelo en
          el mismo navegador desde el que lo pediste. Si no llega en unos minutos, mira en spam. Si
          te registraste con Google, usa «Continuar con Google».
        </p>
      </InfoSection>
      <InfoSection title="Eliminar mi cuenta">
        <p>
          En Perfil → Ajustes → Cuenta. Se borran al momento tu cuenta, tu biblioteca, tus reseñas y
          tu foto. No se puede deshacer, así que exporta antes una copia si la quieres.
        </p>
      </InfoSection>
      <InfoSection id="contacto" title="Contacto">
        <p>
          Kata la hace una sola persona, Laanga. Escríbeme por{' '}
          <a href="https://x.com/laanga_xyz" target="_blank" rel="noreferrer">
            X (@laanga_xyz)
          </a>{' '}
          o desde{' '}
          <a href="https://www.laanga.xyz" target="_blank" rel="noreferrer">
            laanga.xyz
          </a>
          , donde está mi correo. Si algo falla, cuéntame qué estabas haciendo y en qué dispositivo,
          y no incluyas tu contraseña.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
