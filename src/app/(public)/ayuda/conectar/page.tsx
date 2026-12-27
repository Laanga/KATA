import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { InfoPage, InfoSection } from '@/components/layout/InfoPage';
import { mcpEnabled } from '@/lib/mcp/config';
import { SITE_URL } from '@/lib/utils/site';

export const metadata: Metadata = {
  title: 'Conectar Kata con Claude o ChatGPT',
  description: 'Añade Kata a tu asistente para que recomiende según tus notas y guarde títulos.',
  alternates: { canonical: '/ayuda/conectar' },
};

export default function ConnectHelpPage() {
  if (!mcpEnabled()) notFound();
  const address = `${SITE_URL}/mcp`;
  return (
    <InfoPage
      title="Conecta Kata con tu asistente"
      intro="Claude o ChatGPT podrán ver tu biblioteca para recomendarte mejor y guardar títulos por ti."
    >
      <InfoSection title="La dirección de Kata">
        <p>Es la misma para todo el mundo. Cada persona entra después con su cuenta.</p>
        <p>
          <code>{address}</code>
        </p>
      </InfoSection>
      <InfoSection title="En Claude">
        <ol>
          <li>
            Abre{' '}
            <a href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">
              los conectores de Claude
            </a>
            , pulsa Añadir (Add) y elige el conector personalizado (Add custom connector).
          </li>
          <li>Pega la dirección de Kata, ponle de nombre «Kata» y añádelo.</li>
          <li>Pulsa Conectar (Connect), entra con tu cuenta de Kata y pulsa Permitir.</li>
        </ol>
        <p>
          Funciona también en el plan gratuito, que admite un conector personalizado. En una cuenta
          de empresa tiene que añadirlo antes quien la administra.
        </p>
      </InfoSection>
      <InfoSection title="En ChatGPT">
        <ol>
          <li>
            Desde el ordenador, abre{' '}
            <a href="https://chatgpt.com/plugins" target="_blank" rel="noreferrer">
              los plugins de ChatGPT
            </a>
            , pulsa el botón + y elige añadir un servidor MCP (Add custom MCP server).
          </li>
          <li>Pega la dirección de Kata, elige OAuth como autenticación y créalo.</li>
          <li>Instálalo, entra con tu cuenta de Kata y pulsa Permitir.</li>
        </ol>
        <p>
          Que aparezca esa opción depende de tu plan de ChatGPT. Al empezar una conversación,
          escribe @ y elige Kata.
        </p>
      </InfoSection>
      <InfoSection title="Qué pedirle">
        <ul>
          <li>«¿Qué veo esta noche? Mira mis notas en Kata.»</li>
          <li>«Añade Celeste a mi Kata como pendiente.»</li>
          <li>«He terminado Dune. Ponle un 4,5.»</li>
          <li>«Hazme una colección con mis pendientes de ciencia ficción.»</li>
        </ul>
        <p>Los asistentes se equivocan a veces: comprueba lo que guardan.</p>
      </InfoSection>
      <InfoSection title="Qué puede hacer">
        <p>
          Puede ver tu biblioteca, tus notas, tus reseñas, tu nombre de usuario y tu correo. También
          añadir y editar títulos y crear colecciones. No puede borrar títulos ni colecciones, ni
          cambiar tu cuenta.
        </p>
        <p>
          Lo que lea se trata según las condiciones de tu asistente. Para quitarle el acceso, entra
          en Perfil → Ajustes → Aplicaciones conectadas y pulsa Desconectar.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
