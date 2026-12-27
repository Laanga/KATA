/**
 * Los diálogos nativos se pintan por encima de todo y dejan inerte el resto de la página, así que
 * un aviso puesto en `body` quedaría borroso detrás. El contenedor de avisos se muda al diálogo
 * abierto más reciente y vuelve a `body` cuando no queda ninguno.
 */
const dialogs: HTMLElement[] = [];
let host: HTMLElement | null = null;
const listeners = new Set<() => void>();

function place() {
  const parent = dialogs.at(-1) ?? document.body;
  if (host && host.parentElement !== parent) parent.appendChild(host);
  listeners.forEach((listener) => listener());
}

export function mountToastHost() {
  const element = document.createElement('div');
  host = element;
  place();
  return {
    element,
    remove: () => {
      element.remove();
      if (host === element) host = null;
    },
  };
}

export function showToastsIn(dialog: HTMLElement) {
  dialogs.push(dialog);
  place();
  return () => {
    dialogs.splice(dialogs.indexOf(dialog), 1);
    place();
  };
}

export const hasOpenDialog = () => dialogs.length > 0;

export function onDialogsChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
