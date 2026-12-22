/// <reference types="astro/client" />
import type { Produto } from './lib/catalog';

declare global {
  namespace App {
    // Preenchido por server/http/pages.mjs a cada requisição.
    interface Locals { catalogo?: Produto[]; rascunhos?: boolean }
  }
}
