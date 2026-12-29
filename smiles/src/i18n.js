// Selector ES | EN: cambia texto, aria, alt, título y meta descripción; guarda la elección en localStorage; el idioma
// del navegador manda por defecto la primera vez. Al cambiar: ScrollTrigger.refresh() (redibuja el vidrio y vuelve a medir
// las escenas).
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

const DICT = {
  es: {
    meta: {
      title: 'Smiles by Fabelo · Odontología general y familiar en Miami Lakes',
      description: 'Odontología general y familiar con el Dr. Luis Fabelo en Miami Lakes, FL: limpiezas, implantes, coronas, diseño de sonrisa y más, con planificación digital.',
    },
    nav: {
      marca: 'Smiles by Fabelo, volver al inicio', logoAlt: 'Smiles by Fabelo',
      nosotros: 'Nosotros', servicios: 'Servicios', planes: 'Planes', preguntas: 'Preguntas',
    },
    hero: {
      ariaLabel: 'Sonrisas sanas y con confianza',
      l1: 'Sonrisas <b>sanas</b>', l2: 'y con confianza',
      texto: 'Odontología general y familiar en Miami Lakes con el Dr. Luis Fabelo.',
    },
    pecas: {
      tituloL1: 'Implantes dentales,', tituloL2: 'hechos para <em>durar.</em>',
      corpo: 'Un implante reemplaza el diente perdido y devuelve función con un resultado de aspecto natural. Son tres piezas, planificadas juntas antes del procedimiento.',
      p1: { num: '01', titulo: 'Corona', texto: 'La parte que se ve al sonreír. Cerámica hecha a medida, en el color y la forma de tus dientes.' },
      p2: { num: '02', titulo: 'Pilar', texto: 'Une la corona al implante. Queda oculto bajo la encía y sostiene la corona en el ángulo correcto.' },
      p3: { num: '03', titulo: 'Implante dental', texto: 'Va en el hueso, en lugar de la raíz. En 3 a 4 meses se integra y funciona como un diente tuyo.' },
    },
    tratamentos: {
      tituloL1: 'Cada sonrisa,', tituloL2: 'con su propio <em>plan.</em>',
      corpo: 'Diseño de sonrisa, blanqueamiento, coronas y prótesis parciales: todo empieza por la misma evaluación, con el plan por escrito.',
      p1: { rotulo: 'Diseño de sonrisa', titulo: 'Restauraciones hechas a tu medida', texto: 'Carillas y restauraciones de cerámica corrigen espacios, forma, color o desgaste, cuidando el esmalte natural.' },
      p2: { rotulo: 'Blanqueamiento', titulo: 'Un color parejo, con la escala a la vista', texto: 'Guarda hecha a medida y gel en la concentración justa para usar en casa, revisando el color en cada cita.' },
      p3: { rotulo: 'Coronas', titulo: 'Hechas a tu medida, con impresión digital', texto: 'Para dientes muy dañados o después de un tratamiento de conducto, devuelven forma y función.' },
      p4: { rotulo: 'Prótesis parciales', titulo: 'Para masticar con comodidad', texto: 'Sustituyen varios dientes perdidos, con ajustes pensados para que la mordida quede cómoda y estable.' },
    },
    planejamento: {
      tituloL1: 'Planificado antes,', tituloL2: 'en la <em>computadora.</em>',
      corpo: 'Del escaneo al resultado final, cada etapa sale del mismo archivo digital. Ves el plan antes de empezar.',
      p1: { num: '01', titulo: 'Tomografía 3D', texto: 'Vemos el hueso en tres dimensiones: altura, grosor y por dónde pasan los nervios.' },
      p2: { num: '02', titulo: 'Escaneo digital', texto: 'Un escáner registra tu boca en pocos minutos, sin pasta ni cucharilla.' },
      p3: { num: '03', titulo: 'Tratamiento guiado', texto: 'Una guía digital ayuda a planificar cada paso al milímetro: más precisión, recuperación más cómoda.' },
      p4: { num: '04', titulo: 'Resultado a medida', texto: 'Tu corona, carilla o prótesis sale del mismo archivo digital, en el color y la forma correctos.' },
    },
    claras: {
      palavra1: 'Todo', palavra2: 'claro', frase1: 'distintos planes', frase2: 'de financiamiento',
      texto: 'Ofrecemos distintos planes y opciones de financiamiento para que puedas hacer tu tratamiento de forma más accesible. Consúltanos.',
      cta: 'Conoce tus opciones',
    },
    equipe: {
      tituloL1: 'Sobre', tituloL2: '<em>nosotros.</em>',
      corpo: 'En Smiles by Fabelo cuidamos la sonrisa de toda la familia. Combinamos tecnología, comodidad y un equipo que te hace sentir en confianza desde que llegas. Creemos que una sonrisa sana y bonita cambia la forma en que te ves y te sientes.',
      fotoAlt: 'Dr. Luis Fabelo, dentista general y familiar',
      nome: 'Dr. Luis Fabelo', especialidad: 'Odontología general y familiar',
      cargo: 'Director clínico',
      bio: 'El Dr. Fabelo quiere ser el dentista que te escucha, te explica con paciencia y se gana tu confianza en cada visita. Nacido en La Habana, llegó a Estados Unidos en 1980, a los 7 años, y creció en Nueva York. En 1991 se mudó a Miami. Estudió en Florida International University y obtuvo su título de DDS en Howard University College of Dentistry.',
      cta: 'Agendar con él',
    },
    agendar: {
      ariaLabel: 'Agenda tu cita', l1: 'Agenda <b>tu</b>', l2: 'cita',
      corpo: 'La primera cita incluye una evaluación completa y una conversación sin prisa sobre tu tratamiento.',
      horarioLbl: 'Horario', horario: 'Lun, 9:00 a 18:00<br />Mar, 9:00 a 12:00<br />Mié y jue, 9:00 a 18:00<br />Vie a dom, cerrado',
      direccionLbl: 'Dirección', telefonoLbl: 'Teléfono',
      segurosLbl: 'Seguros', seguros: 'Consúltanos sobre tu seguro dental.',
      con: 'Con ', fNombre: 'Tu nombre', errNombre: 'Dinos tu nombre.',
      fTelefono: 'Tu teléfono', errTelefono: 'Revisa el número: 10 dígitos con el código de área.',
      queBuscas: '¿Qué buscas?', optLimpieza: 'Limpieza', optImplante: 'Implante', optCorona: 'Corona',
      optBlanqueamiento: 'Blanqueamiento', optOtro: 'Otro',
      mejorHorario: 'Mejor horario', optManana: 'Mañana', optTarde: 'Tarde', optNoche: 'Noche',
      enviar: 'Solicitar cita',
    },
    perguntas: {
      tituloL1: 'Preguntas', tituloL2: 'de quien <em>llega.</em>',
      corpo: '¿No encontraste la tuya? <a class="link" href="tel:+13058216388">Llámanos</a> y te respondemos.',
      q1: '¿Cada cuánto debo cambiar el cepillo?', r1: 'Cada 3 meses, y siempre después de una gripe.',
      q2: '¿Siempre hay que sacar las muelas del juicio?', r2: 'No. Si no duelen, no se infectan y puedes limpiarlas bien, pueden quedarse.',
      q3: '¿Por qué necesito una consulta para un presupuesto?', r3: 'Cada boca es distinta, y el tratamiento se define después de evaluarla.',
      q4: '¿Necesito limpieza si mis dientes se ven bien?', r4: 'Sí. La placa y el sarro no siempre se ven y pueden inflamar las encías.',
    },
    rodape: {
      planificacion: 'Planificación', agendar: 'Agendar',
      horario: 'Lun, mié y jue, 9:00 a 18:00 · Mar, 9:00 a 12:00',
      director: 'Director clínico: Dr. Luis Fabelo, DDS',
    },
  },
  en: {
    meta: {
      title: 'Smiles by Fabelo · General & Family Dentistry in Miami Lakes',
      description: 'General and family dentistry with Dr. Luis Fabelo in Miami Lakes, FL: cleanings, implants, crowns, smile design and more, with digital planning.',
    },
    nav: {
      marca: 'Smiles by Fabelo, back to home', logoAlt: 'Smiles by Fabelo',
      nosotros: 'About us', servicios: 'Services', planes: 'Plans', preguntas: 'FAQ',
    },
    hero: {
      ariaLabel: 'Healthy, confident smiles',
      l1: 'Healthy, <b>confident</b>', l2: 'smiles',
      texto: 'General and family dentistry in Miami Lakes with Dr. Luis Fabelo.',
    },
    pecas: {
      tituloL1: 'Dental implants,', tituloL2: 'built to <em>last.</em>',
      corpo: "A dental implant replaces a missing tooth and restores function with a natural-looking result. It's three pieces, planned together before the procedure.",
      p1: { num: '01', titulo: 'Crown', texto: 'The part you see when you smile. Custom ceramic, in the color and shape of your teeth.' },
      p2: { num: '02', titulo: 'Abutment', texto: 'Connects the crown to the implant. It stays hidden under the gum and holds the crown at the right angle.' },
      p3: { num: '03', titulo: 'Dental implant', texto: 'Placed in the bone in place of the root. In 3 to 4 months it integrates and works like your own tooth.' },
    },
    tratamentos: {
      tituloL1: 'Every smile,', tituloL2: 'with its own <em>plan.</em>',
      corpo: 'Smile design, whitening, crowns and partial dentures all start with the same exam, with a written plan.',
      p1: { rotulo: 'Smile design', titulo: 'Restorations made just for you', texto: 'Veneers and ceramic restorations fix spacing, shape, color or wear, while protecting your natural enamel.' },
      p2: { rotulo: 'Whitening', titulo: 'An even shade, checked on the scale', texto: 'A custom tray and the right gel strength to use at home, checking your shade with us at every visit.' },
      p3: { rotulo: 'Crowns', titulo: 'Custom-made, with digital printing', texto: 'For badly damaged teeth or after a root canal, a crown restores shape and function.' },
      p4: { rotulo: 'Partial dentures', titulo: 'For comfortable chewing', texto: 'Replace several missing teeth, adjusted so your bite feels comfortable and stable.' },
    },
    planejamento: {
      tituloL1: 'Planned ahead,', tituloL2: 'on the <em>computer.</em>',
      corpo: 'From the scan to the final result, every stage comes from the same digital file. You see the plan before starting.',
      p1: { num: '01', titulo: '3D scan', texto: 'We see the bone in three dimensions: height, width and where the nerves run.' },
      p2: { num: '02', titulo: 'Digital scan', texto: 'A scanner captures your mouth in a few minutes, no trays or putty.' },
      p3: { num: '03', titulo: 'Guided treatment', texto: 'A digital guide helps plan every step to the millimeter: more precision, easier recovery.' },
      p4: { num: '04', titulo: 'Custom result', texto: 'Your crown, veneer or denture comes from the same digital file, in the right color and shape.' },
    },
    claras: {
      palavra1: 'All', palavra2: 'clear', frase1: 'flexible plans', frase2: 'and financing',
      texto: 'We offer different plans and financing options to make your treatment more accessible. Ask us.',
      cta: 'See your options',
    },
    equipe: {
      tituloL1: 'About', tituloL2: '<em>us.</em>',
      corpo: "At Smiles by Fabelo we take care of the whole family's smile. We combine technology, comfort and a team that makes you feel at ease from the moment you arrive. We believe a healthy, beautiful smile changes how you see yourself and how you feel.",
      fotoAlt: 'Dr. Luis Fabelo, general and family dentist',
      nome: 'Dr. Luis Fabelo', especialidad: 'General and family dentistry',
      cargo: 'Clinic director',
      bio: "Dr. Fabelo wants to be the dentist who listens, explains patiently and earns your trust at every visit. Born in Havana, he came to the United States in 1980, at age 7, and grew up in New York. In 1991 he moved to Miami. He studied at Florida International University and earned his DDS from Howard University College of Dentistry.",
      cta: 'Book with him',
    },
    agendar: {
      ariaLabel: 'Book your visit', l1: 'Book <b>your</b>', l2: 'visit',
      corpo: 'Your first visit includes a full exam and an unhurried conversation about your treatment.',
      horarioLbl: 'Hours', horario: 'Mon, 9am to 6pm<br />Tue, 9am to 12pm<br />Wed & Thu, 9am to 6pm<br />Fri to Sun, closed',
      direccionLbl: 'Address', telefonoLbl: 'Phone',
      segurosLbl: 'Insurance', seguros: 'Ask us about your dental insurance.',
      con: 'With ', fNombre: 'Your name', errNombre: 'Tell us your name.',
      fTelefono: 'Your phone', errTelefono: 'Check the number: 10 digits with the area code.',
      queBuscas: 'What are you looking for?', optLimpieza: 'Cleaning', optImplante: 'Implant', optCorona: 'Crown',
      optBlanqueamiento: 'Whitening', optOtro: 'Other',
      mejorHorario: 'Best time', optManana: 'Morning', optTarde: 'Afternoon', optNoche: 'Evening',
      enviar: 'Request an appointment',
    },
    perguntas: {
      tituloL1: 'Questions', tituloL2: 'from new <em>patients.</em>',
      corpo: "Didn't find yours? <a class=\"link\" href=\"tel:+13058216388\">Call us</a> and we'll answer.",
      q1: 'How often should I change my toothbrush?', r1: 'Every 3 months, and always after having the flu.',
      q2: 'Do wisdom teeth always need to come out?', r2: "No. If they don't hurt, aren't infected, and you can clean them well, they can stay.",
      q3: 'Why do I need a consultation to get a quote?', r3: 'Every mouth is different, and treatment is planned only after an exam.',
      q4: 'Do I need a cleaning if my teeth look fine?', r4: "Yes. Plaque and tartar aren't always visible and can still inflame your gums.",
    },
    rodape: {
      planificacion: 'Planning', agendar: 'Book now',
      horario: 'Mon, Wed & Thu, 9am to 6pm · Tue, 9am to 12pm',
      director: 'Clinic director: Dr. Luis Fabelo, DDS',
    },
  },
};

function aplicaTextos(lang) {
  const dict = DICT[lang];
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const v = get(dict, el.dataset.i18n);
    if (v != null) el.innerHTML = v;
  }
  for (const el of document.querySelectorAll('[data-i18n-aria]')) {
    const v = get(dict, el.dataset.i18nAria);
    if (v != null) el.setAttribute('aria-label', v);
  }
  for (const el of document.querySelectorAll('[data-i18n-alt]')) {
    const v = get(dict, el.dataset.i18nAlt);
    if (v != null) el.alt = v;
  }
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
    const v = get(dict, el.dataset.i18nPlaceholder);
    if (v != null) el.placeholder = v;
  }
  document.title = get(dict, 'meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', get(dict, 'meta.description'));
}

export function aplicaIdioma(lang, { refresca = true } = {}) {
  lang = lang === 'en' ? 'en' : 'es';
  document.documentElement.lang = lang;
  aplicaTextos(lang);
  document.querySelectorAll('.nav__idioma button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  try { localStorage.setItem('idioma', lang); } catch { /* almacenamiento no disponible */ }
  if (refresca) {
    // dos cuadros: el nuevo alto de las secciones (el texto cambió) se mide antes de redibujar el vidrio
    requestAnimationFrame(() => requestAnimationFrame(() => ScrollTrigger.refresh()));
  }
}

export function iniciaIdioma() {
  let guardado = null;
  try { guardado = localStorage.getItem('idioma'); } catch { /* ignorado */ }
  const inicial = guardado || (navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'es');
  aplicaIdioma(inicial, { refresca: false });
  document.querySelectorAll('.nav__idioma button').forEach((b) => {
    b.addEventListener('click', () => aplicaIdioma(b.dataset.lang));
  });
}
