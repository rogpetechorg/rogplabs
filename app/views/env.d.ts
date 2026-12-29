/// <reference types="astro/client" />
import type { Produto } from '../helpers/catalog';

declare global {
  namespace App {
    // Preenchido por lib/http/pages.mjs a cada requisição.
    interface Locals { catalogo?: Produto[]; testes?: Produto[]; rascunhos?: boolean; metodos?: string[]; vendaPara?: 'publico' | 'equipe' }
  }
}
