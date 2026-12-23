// Lleva a la dirección oficial a quien entre por la antigua (workers.dev) o con www.
if (/\.workers\.dev$|^www\./.test(location.hostname)) {
  location.replace("https://diassinciberataques.com" + location.pathname + location.search + location.hash);
}
