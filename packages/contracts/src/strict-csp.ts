import { z } from "zod";

/**
 * Importar PRIMEIRO no navegador (`import "@bbdc/contracts/strict-csp"` no topo de `apps/web/src/main.tsx`):
 * o Zod testa `Function("")` ao criar cada schema de objeto e, mesmo com o erro capturado, a CSP estrita do celular
 * (ADR-0012) reporta `securitypolicyviolation` (script-src eval). `jitless` desliga esse teste; a validação é a mesma.
 * Fica fora do índice do pacote para não valer na API (servidor sem CSP de página).
 */
z.config({ jitless: true });
