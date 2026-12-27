import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPage, InfoSection } from '@/components/layout/InfoPage';

export const metadata: Metadata = {
  title: 'Privacidad',
  description: 'Qué datos guarda Kata, para qué, quién los trata y cómo borrarlos.',
  alternates: { canonical: '/privacidad' },
};

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacidad"
      intro="Kata guarda lo necesario para que tengas tu biblioteca. No vende datos ni muestra anuncios."
      updated="27 de diciembre de 2026"
    >
      <InfoSection title="Quién responde">
        <p>
          Kata es un proyecto personal de Laanga. Mi nombre y mi correo están en{' '}
          <a href="https://www.laanga.xyz" target="_blank" rel="noreferrer">
            laanga.xyz
          </a>
          . Escríbeme ahí para cualquier asunto sobre tus datos.
        </p>
      </InfoSection>
      <InfoSection title="Qué se guarda">
        <ul>
          <li>
            Tu cuenta: correo, nombre de usuario, contraseña cifrada y, si la añades, tu foto. Si
            entras con Google, también el nombre y la foto que envía Google.
          </li>
          <li>Tu biblioteca: títulos, estados, notas, reseñas, fechas y colecciones.</li>
          <li>
            Tus preferencias, las aplicaciones que conectas y cuántas búsquedas haces por minuto.
          </li>
          <li>
            Datos técnicos de cada visita, como la dirección IP, en los registros de los servidores.
          </li>
        </ul>
        <p>
          Se usan para darte el servicio que pides, protegerlo de abusos y corregir fallos. Tu
          biblioteca es privada: las demás personas que usan Kata no pueden verla.
        </p>
      </InfoSection>
      <InfoSection title="Quién más los trata">
        <ul>
          <li>Supabase guarda la cuenta, la biblioteca y las fotos.</li>
          <li>
            Vercel aloja la web y cuenta visitas y algunas acciones, como completar la bienvenida,
            sin cookies.
          </li>
          <li>Google interviene solo si eliges entrar con tu cuenta de Google.</li>
          <li>
            TMDB, IGDB, Google Books y Open Library reciben lo que buscas y los títulos cuya ficha
            consultas, pero no quién lo hace.
          </li>
        </ul>
        <p>Algunos están fuera de la Unión Europea y tratan los datos con sus propias garantías.</p>
      </InfoSection>
      <InfoSection title="Si conectas un asistente">
        <p>
          Claude, ChatGPT o la aplicación que elijas podrá leer tu biblioteca, tu nombre de usuario
          y tu correo, y añadir o editar títulos. Lo que lea se rige por la política de esa
          aplicación. Solo ocurre si tú lo permites, y puedes desconectarla cuando quieras en
          Ajustes.
        </p>
      </InfoSection>
      <InfoSection title="Cookies">
        <p>
          Kata usa solo las necesarias para mantener la sesión y terminar de conectar una
          aplicación. En tu navegador guarda también portadas y si ya viste la bienvenida.
        </p>
      </InfoSection>
      <InfoSection title="Cuánto tiempo y qué puedes hacer">
        <p>
          Tus datos se conservan mientras tengas cuenta. En Perfil → Ajustes puedes corregirlos,
          exportarlos o eliminar la cuenta con todo su contenido. Las copias de seguridad pueden
          tardar un tiempo en renovarse.
        </p>
        <p>
          También puedes pedir acceso, rectificación, supresión, limitación, oposición o
          portabilidad <Link href="/ayuda#contacto">escribiéndome</Link>, y reclamar ante la{' '}
          <a href="https://www.aepd.es" target="_blank" rel="noreferrer">
            Agencia Española de Protección de Datos
          </a>
          .
        </p>
      </InfoSection>
    </InfoPage>
  );
}
