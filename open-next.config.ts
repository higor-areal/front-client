import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Sem cache incremental persistente por enquanto (nenhuma rota usa ISR pesado).
// Para ativar depois com R2: https://opennext.js.org/cloudflare/caching
export default defineCloudflareConfig({});
