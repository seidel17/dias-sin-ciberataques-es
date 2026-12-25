// Guías de «qué hacer si…». Cada plazo o cifra está sacado de la fuente oficial que se enlaza.
export const GUIDES = [
  {
    slug: "dni-filtrado", chip: "DNI", data: ["identidad"],
    title: "Han filtrado mi DNI: qué hago",
    intro: "Que tu número de DNI esté en una filtración no significa que ya lo estén usando. El riesgo es que alguien contrate algo haciéndose pasar por ti, así que lo importante es enterarte pronto.",
    steps: [
      ["Averigua qué se llevaron", "No es lo mismo el número que una foto del documento por las dos caras: con la foto es más fácil suplantarte. Mira el aviso de la empresa o pregúntaselo."],
      ["Comprueba si hay préstamos a tu nombre", "Pide tu informe a la CIRBE, la central de riesgos del Banco de España. Es un servicio público donde aparecen los préstamos, créditos y avales que las entidades declaran a tu nombre. Repítelo dentro de unos meses."],
      ["Atento a las señales", "Facturas que no te suenan, avisos de impago, contratos de luz o teléfono que no has pedido o cartas de Hacienda por ingresos que no son tuyos."],
      ["Si alguien lo usa, denuncia", "Ve a la Policía Nacional o a la Guardia Civil con las pruebas. Después envía la denuncia a la empresa donde se hizo el contrato y pide que lo anule."],
      ["No mandes más fotos del DNI", "Desconfía de quien te lo pida «para verificar» la filtración. Es una estafa habitual tras un ataque."],
    ],
    ask: [["¿Tengo que renovar el DNI?", "Renovarlo no cambia tu número, así que no arregla la filtración. Sí tiene sentido si te han robado o has perdido el documento."]],
    links: [
      ["INCIBE: para qué sirve el informe de la CIRBE", "https://www.incibe.es/ciudadania/blog/el-servicio-del-cirbe-y-su-utilidad-en-la-deteccion-temprana-de-operaciones"],
      ["INCIBE: suplantación de identidad", "https://www.incibe.es/ciudadania/tematicas/virus-amenazas/suplantacion-de-identidad"],
    ],
  },
  {
    slug: "iban-o-tarjeta-filtrados", chip: "IBAN o tarjeta", data: ["bancarios"],
    title: "Han filtrado mi IBAN o mi tarjeta: qué hago",
    intro: "No es igual de grave. Con el número completo de la tarjeta pueden intentar comprar. Solo con el IBAN no pueden vaciarte la cuenta, pero sí intentar pasarte recibos o engañarte por teléfono.",
    steps: [
      ["Si es la tarjeta, bloquéala ya", "Hazlo desde la app del banco o llamando al número que aparece en su web, y pide una nueva. No esperes a ver un cargo raro."],
      ["Activa los avisos de movimientos", "Así te enteras al momento de cualquier compra, transferencia o recibo."],
      ["Si solo es el IBAN, vigila los recibos", "Un recibo que nunca autorizaste se puede devolver durante 13 meses desde el cargo. Avisa a tu banco en cuanto lo veas."],
      ["Si hay un cargo que no es tuyo, reclama", "Comunícalo al banco sin esperar. Una vez avisado, no respondes de lo que se cargue después. Antes del aviso, tu límite general es de 50 euros, salvo negligencia grave. Guarda la denuncia y los justificantes."],
      ["Cuelga si «te llama el banco»", "Tu banco no te pide claves, códigos de SMS ni que muevas el dinero a una «cuenta segura». Cuelga y llama tú."],
    ],
    ask: [["¿Tengo que cambiar de cuenta?", "Normalmente no hace falta si solo se ha filtrado el IBAN. Pregunta a tu banco si empiezan a llegarte recibos que no reconoces."]],
    links: [
      ["Banco de España: devolver un recibo", "https://clientebancario.bde.es/pcb/es/menu-horizontal/productosservici/serviciospago/Adeudos_domiciliados.html"],
      ["Banco de España: uso fraudulento de tarjetas", "https://clientebancario.bde.es/pcb/es/menu-horizontal/productosservici/serviciospago/tarjetas/guia-textual/uso-fraudulento/"],
    ],
  },
  {
    slug: "contrasena-filtrada", chip: "Contraseña", data: ["contraseñas"],
    title: "Han filtrado mi contraseña: qué hago",
    intro: "Los atacantes prueban la misma contraseña en el correo, las redes y las tiendas. Si la repites, el problema no es una cuenta: son todas.",
    steps: [
      ["Cámbiala en ese servicio", "Entra escribiendo tú la dirección o desde la app, nunca desde un enlace que te llegue por correo o SMS."],
      ["Cámbiala donde la repitas", "Empieza por el correo: quien entra ahí puede recuperar las demás cuentas."],
      ["Activa la verificación en dos pasos", "Aunque tengan la contraseña, les faltará el segundo código. Mejor con una app o una llave de acceso que por SMS."],
      ["Cierra las sesiones abiertas", "Busca «dispositivos» o «sesiones» en los ajustes, expulsa los que no conozcas y revisa el correo y el teléfono de recuperación."],
      ["Usa un gestor de contraseñas", "Crea una distinta para cada sitio y las recuerda por ti."],
    ],
    ask: [["¿Cómo sé si está en más filtraciones?", "Have I Been Pwned te dice gratis en qué filtraciones conocidas aparece tu correo. No escribas tus contraseñas en webs que prometen «comprobarlas»."]],
    links: [
      ["INCIBE: mis datos aparecen en una filtración", "https://www.incibe.es/ciudadania/blog/mis-datos-personales-aparecen-en-una-filtracion-que-puedo-hacer"],
      ["Have I Been Pwned (en inglés)", "https://haveibeenpwned.com/"],
    ],
  },
  {
    slug: "correo-o-telefono-filtrados", chip: "Correo o teléfono", data: ["contacto", "compras"],
    title: "Han filtrado mi correo o mi teléfono: qué hago",
    intro: "Es lo más frecuente. No pueden entrar en tus cuentas solo con eso, pero sí mandarte mensajes muy creíbles, con tu nombre y hasta con un pedido real.",
    steps: [
      ["Desconfía aunque sepan cosas de ti", "Que conozcan tu nombre, tu dirección o tu última compra ya no demuestra que sean la empresa."],
      ["No pulses enlaces", "Paquetes retenidos, multas, devoluciones o «confirma tus datos»: entra tú en la web o la app oficial y míralo allí."],
      ["No des códigos por teléfono", "Ninguna empresa necesita el código que te acaba de llegar por SMS. Si te lo piden, están intentando entrar en tu cuenta."],
      ["Si te quedas sin cobertura de golpe, llama a tu operadora", "Puede ser un duplicado de tu SIM para recibir tus códigos. Avisa también al banco."],
      ["Si ya has picado, actúa rápido", "Cambia la contraseña, llama al banco si diste datos de pago, guarda capturas y denuncia."],
    ],
    ask: [["¿Debo cambiar de número o de correo?", "Casi nunca compensa. Marca los mensajes como spam, bloquea los números y activa la verificación en dos pasos."]],
    links: [
      ["INCIBE: mis datos aparecen en una filtración", "https://www.incibe.es/ciudadania/blog/mis-datos-personales-aparecen-en-una-filtracion-que-puedo-hacer"],
    ],
  },
  {
    slug: "datos-de-salud-filtrados", chip: "Datos de salud", data: ["salud"],
    title: "Han filtrado mis datos de salud: qué hago",
    intro: "Son de los datos más delicados y no se pueden cambiar. El riesgo principal es que los usen para engañarte o para presionarte.",
    steps: [
      ["Pregunta qué datos son", "Pide al centro o a la aseguradora que te diga qué se filtró de tu historial. Tienes derecho a saberlo."],
      ["Desconfía de quien los mencione", "Falsas citas, tratamientos, recibos o devoluciones del seguro. Llama tú al número oficial del centro."],
      ["Si te chantajean, no pagues", "Pagar no garantiza que borren nada. No contestes, guarda capturas y denuncia ante la Policía Nacional o la Guardia Civil."],
      ["Busca apoyo si lo necesitas", "El 017 de INCIBE también atiende con psicólogos. Es gratuito y confidencial."],
    ],
    ask: [["¿Puedo reclamar?", "Sí. Escribe primero a la entidad y guarda la respuesta. Si crees que no protegió bien tus datos, puedes presentar una reclamación ante la Agencia Española de Protección de Datos."]],
    links: [
      ["AEPD: cómo puede ayudarte", "https://www.aepd.es/preguntas-frecuentes/1-tus-derechos/1-en-que-podemos-ayudarte/FAQ-0101-en-que-podemos-ayudarte-como-ciudadano"],
    ],
  },
];
export const HELP = ["INCIBE: línea de ayuda 017", "https://www.incibe.es/linea-de-ayuda-en-ciberseguridad"];
