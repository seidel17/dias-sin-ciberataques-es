// Solo se ejecuta cuando alguien pide algo que NO existe en la web: es donde aparecen
// los robots que buscan contraseñas, paneles o copias de seguridad.
// Las anotaciones se ven en Cloudflare (Observability). No se guarda la IP.
const RULES = [
  ["busca secretos", /\.(?:env|git|svn|aws|ssh|htpasswd|htaccess|npmrc|DS_Store)|credentials|secrets?\b|id_rsa|config\.(?:json|php|ya?ml)|wrangler/i],
  ["busca copias de seguridad", /backup|dump|\.(?:sql|bak|old|zip|tar|gz|rar|7z)(?:$|\?)/i],
  ["ataque a WordPress", /wp-|wordpress|xmlrpc/i],
  ["busca panel de administración", /admin|login|phpmyadmin|dashboard|cpanel|manager|console/i],
  ["intento de inyección", /<|union[\s+/*]+(?:all[\s+/*]+)?select|\.\.\/|\/etc\/passwd|javascript:|\$\{|\bor\b\s+1=1|sleep\(|cmd=|eval\(/i],
  ["busca programas vulnerables", /\.(?:php\d?|aspx?|jsp|cgi)(?:$|[/?])|cgi-bin|actuator|vendor\/|graphql|\/api(?:\/|$)/i],
];
const HARMLESS = /^\/(?:robots\.txt|sitemap[\w-]*\.xml|favicon\.ico|apple-touch-icon[\w-]*\.png|ads\.txt|(?:site\.web)?manifest(?:\.json)?|\.well-known\/.*)$/i;

function classify(method, target, path) {
  let decoded = target;
  // Dos pasadas: es habitual codificar dos veces para esquivar filtros.
  for (let i = 0; i < 2; i++) { try { decoded = decodeURIComponent(decoded); } catch { break; } }
  for (const [name, pattern] of RULES) if (pattern.test(decoded)) return name;
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) return "intenta enviar datos";
  return HARMLESS.test(path) ? "normal" : "página inexistente";
}

// Verificación de Google Search Console. No la borres: Google la vuelve a comprobar.
// Va aquí y no como archivo para que responda sin redirección.
const GOOGLE_FILE = "googlee0e5065b66178721.html";

// Reloj del robot: Cloudflare lo pone en marcha cada 15 minutos (ver «triggers» en wrangler.jsonc).
// GITHUB_TOKEN es un secreto guardado en Cloudflare; nunca debe escribirse en este archivo.
const ROBOT = "https://api.github.com/repos/seidel17/dias-sin-ciberataques-es/actions/workflows/update.yml/dispatches";

async function startRobot(env) {
  if (!env.GITHUB_TOKEN) throw new Error("Robot: falta el secreto GITHUB_TOKEN en Cloudflare.");
  const res = await fetch(ROBOT, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.GITHUB_TOKEN.trim()}`,
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "dias-sin-ciberataques-es",
    },
    body: JSON.stringify({ ref: "main" }),
  });
  if (!res.ok) throw new Error(`Robot: GitHub responde ${res.status}. ${res.status === 401 ? "La clave ha caducado o está mal copiada." : (await res.text()).slice(0, 200)}`);
  console.log({ tipo: "robot en marcha", sospechoso: false });
}

// Página de error con el aspecto de la web, para quien llega por un enlace roto.
const NOT_FOUND = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Página no encontrada</title><meta name="robots" content="noindex"><link rel="stylesheet" href="/style.css"></head>
<body><main class="container detail"><h1>Esta página no existe</h1>
<p class="intro">Puede que el enlace esté mal copiado o que la página haya cambiado de sitio.</p>
<p class="more"><a href="/">Ir al contador de ciberataques →</a></p></main></body></html>
`;

export default {
  async scheduled(controller, env) {
    await startRobot(env);
  },
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === `/${GOOGLE_FILE}`) {
      return new Response(`google-site-verification: ${GOOGLE_FILE}`, {
        headers: { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff" },
      });
    }
    const cf = request.cf || {};
    const type = classify(request.method, url.pathname + url.search, url.pathname);
    console.log({
      tipo: type,
      sospechoso: !["normal", "página inexistente"].includes(type),
      ruta: (url.pathname + url.search).slice(0, 300),
      metodo: request.method,
      pais: cf.country || "",
      red: cf.asOrganization || "",
      programa: (request.headers.get("user-agent") || "").slice(0, 200),
    });
    return new Response(request.method === "HEAD" ? null : NOT_FOUND, {
      status: 404,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; style-src 'self'; img-src 'self'; frame-ancestors 'none'",
        "Cache-Control": "no-store",
      },
    });
  },
};
