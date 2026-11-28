// Gera um par de chaves VAPID para Web Push. Copie para o .env.local.
import { generateVAPIDKeys } from "web-push";
import { randomBytes } from "node:crypto";

const { publicKey, privateKey } = generateVAPIDKeys();
console.log("# Cole no .env.local (e nas variáveis do servidor de produção):");
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log(`CRON_SECRET=${randomBytes(32).toString("hex")}`);
