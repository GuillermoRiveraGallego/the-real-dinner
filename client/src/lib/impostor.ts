/**
 * El Impostor: todos reciben la misma palabra secreta menos el impostor (o impostores).
 * Por turnos, cada uno dice UNA palabra relacionada; luego se vota a quién expulsar.
 * Si expulsan a todos los impostores gana el grupo; si los impostores llegan a ser tantos
 * como el resto, ganan ellos. Opcional: un impostor pillado puede robar la victoria si
 * adivina la palabra.
 */
import { pickOne, shuffle, type RandomSource } from './random';
import { storage } from './storage';

export interface WordEntry {
  word: string;
  /** Pista para el impostor: relacionada, pero sin regalar la palabra. */
  hint: string;
}

export interface WordCategory {
  key: string;
  label: string;
  emoji: string;
  words: WordEntry[];
}

const w = (list: string): WordEntry[] =>
  list
    .trim()
    .split('\n')
    .map((l) => l.split('|').map((x) => x.trim()))
    .filter(([word]) => word)
    .map(([word, hint]) => ({ word, hint: hint ?? '' }));

export const CATEGORIES: WordCategory[] = [
  {
    key: 'pena',
    label: 'La peña',
    emoji: '👯',
    words: w(`
      Nacho Lara | Alarma
      Marta | Pastillas
      Guille | Gafas
      Ioana | Rubio
      Lucía | Alturas
      Marco | Rascacielos
      Cris | Rojo
      Adri | Carteras
      Elena | Flequillos
    `),
  },
  {
    key: 'comida',
    label: 'Comida',
    emoji: '🍔',
    words: w(`
      Paella | Domingo
      Tortilla de patatas | Debate
      Sushi | Palillos
      Pizza | Horno
      Hamburguesa | Pan
      Croqueta | Abuela
      Kebab | Madrugada
      Churros | Chocolate
      Jamón | Pata
      Gazpacho | Verano
      Tacos | Lima
      Ramen | Caldo
      Patatas bravas | Picante
      Lentejas | Cuchara
      Cocido | Garbanzos
      Nachos | Queso
      Helado | Cucurucho
      Croissant | Desayuno
      Torrija | Semana Santa
      Calamares | Bocadillo
      Huevos rotos | Yema
      Ensaladilla rusa | Tapa
      Pulpo a la gallega | Pimentón
      Fondue | Suiza
      Palomitas | Cine
    `),
  },
  {
    key: 'zaragoza',
    label: 'Zaragoza',
    emoji: '🦁',
    words: w(`
      El Pilar | Octubre
      El Tubo | Tapas
      Basílica del Pilar | Torres
      La Romareda | Gol
      El Ebro | Agua
      Cachirulo | Cabeza
      Cierzo | Frío
      Ternasco | Cordero
      Adoquín | Caramelo
      Frutas de Aragón | Chocolate
      La Aljafería | Palacio
      Tranvía | Raíles
      Expo 2008 | Torre
      Ofrenda de flores | Virgen
      Cabezudos | Fiestas
      Puente de Piedra | Leones
      Plaza España | Centro
      Parque Grande | Paseo
      Migas | Pastor
      Jota | Baile
      Real Zaragoza | Segunda
      Gigantes | Desfile
      Puerto Venecia | Compras
      Calle Alfonso | Paseo
      Moncayo | Nieve
    `),
  },
  {
    key: 'animales',
    label: 'Animales',
    emoji: '🐾',
    words: w(`
      Pingüino | Hielo
      Jirafa | Cuello
      Delfín | Mar
      Murciélago | Noche
      Pulpo | Tinta
      Canguro | Bolsa
      Camaleón | Color
      Perezoso | Lento
      Tiburón | Aleta
      Elefante | Memoria
      Mosquito | Picor
      Loro | Repetir
      Caracol | Casa
      Búho | Sabio
      Cebra | Rayas
      Abeja | Miel
      Tortuga | Caparazón
      Flamenco | Rosa
      Cocodrilo | Lágrimas
      Panda | Bambú
      Gallina | Huevo
      Mapache | Antifaz
      Medusa | Picadura
      Hámster | Rueda
      Oveja | Lana
    `),
  },
  {
    key: 'lugares',
    label: 'Lugares',
    emoji: '🏖️',
    words: w(`
      Aeropuerto | Maleta
      Hospital | Bata
      Discoteca | Música
      Gimnasio | Sudor
      Biblioteca | Silencio
      Playa | Toalla
      Cementerio | Flores
      Supermercado | Carro
      Iglesia | Campanas
      Cárcel | Barrotes
      Zoo | Jaulas
      Gasolinera | Depósito
      Peluquería | Tijeras
      Estadio | Grada
      Ikea | Albóndigas
      Mercadona | Hacendado
      Casino | Fichas
      Camping | Tienda
      Parque de atracciones | Cola
      Hotel | Recepción
      Autoescuela | Examen
      Dentista | Miedo
      Acuario | Cristal
      Estación de esquí | Remonte
      Museo | Cuadro
    `),
  },
  {
    key: 'profesiones',
    label: 'Profesiones',
    emoji: '👷',
    words: w(`
      Bombero | Manguera
      Astronauta | Casco
      Cirujano | Bisturí
      Payaso | Nariz
      Fontanero | Tubería
      Piloto | Cabina
      Profesor | Pizarra
      Camarero | Bandeja
      Policía | Placa
      Influencer | Seguidores
      Arquitecto | Planos
      Mago | Chistera
      Peluquero | Secador
      Socorrista | Silbato
      Taxista | Taxímetro
      Detective | Lupa
      Cocinero | Delantal
      Árbitro | Tarjeta
      DJ | Cabina
      Veterinario | Mascota
      Abogado | Juicio
      Panadero | Madrugar
      Cartero | Buzón
      Youtuber | Vídeo
      Electricista | Cable
    `),
  },
  {
    key: 'objetos',
    label: 'Objetos',
    emoji: '🧸',
    words: w(`
      Paraguas | Lluvia
      Microondas | Pitido
      Cepillo de dientes | Baño
      Mando de la tele | Sofá
      Despertador | Mañana
      Espejo | Reflejo
      Tijeras | Cortar
      Mechero | Fuego
      Almohada | Dormir
      Cargador | Batería
      Gafas de sol | Verano
      Llaves | Puerta
      Calcetín | Pareja
      Maleta | Viaje
      Vela | Cumpleaños
      Martillo | Clavo
      Auriculares | Música
      Sartén | Aceite
      Linterna | Oscuridad
      Globo | Fiesta
      Reloj | Muñeca
      Bolígrafo | Firma
      Abanico | Calor
      Patinete | Ruedas
      Hucha | Ahorro
    `),
  },
  {
    key: 'deportes',
    label: 'Deportes',
    emoji: '⚽',
    words: w(`
      Pádel | Pared
      Fútbol | Domingo
      Baloncesto | Canasta
      Tenis | Raqueta
      Natación | Gorro
      Boxeo | Guantes
      Golf | Hoyo
      Esquí | Pista
      Surf | Ola
      Ciclismo | Maillot
      Fórmula 1 | Box
      Ajedrez | Rey
      Bolos | Pleno
      Dardos | Diana
      Escalada | Cuerda
      Futbolín | Barra
      Ping-pong | Mesa
      Maratón | Kilómetros
      Billar | Taco
      Petanca | Jubilados
      Balonmano | Portería
      Rugby | Melé
      Voleibol | Red
      Karate | Cinturón
      Crossfit | Cajón
    `),
  },
  {
    key: 'cine',
    label: 'Cine y series',
    emoji: '🎬',
    words: w(`
      Titanic | Barco
      Harry Potter | Varita
      Star Wars | Espada
      La casa de papel | Máscara
      Shrek | Pantano
      Jurassic Park | Dinosaurio
      Los Simpson | Amarillo
      El Rey León | Sabana
      Breaking Bad | Química
      Juego de Tronos | Dragón
      Toy Story | Juguetes
      Torrente | Policía
      Stranger Things | Ochenta
      Friends | Café
      Spiderman | Telaraña
      Frozen | Hielo
      Piratas del Caribe | Barco
      Squid Game | Muñeca
      El Padrino | Familia
      Matrix | Pastilla
      Aquí no hay quien viva | Vecinos
      Buscando a Nemo | Pez
      Gladiator | Arena
      Avatar | Azul
      Ocho apellidos vascos | Boda
    `),
  },
  {
    key: 'famosos',
    label: 'Famosos',
    emoji: '🌟',
    words: w(`
      Rosalía | Motomami
      Messi | Argentina
      Cristiano Ronaldo | Siu
      Shakira | Caderas
      Rafa Nadal | Tierra batida
      Ibai | Directo
      Bad Bunny | Conejo
      Taylor Swift | Gira
      Elon Musk | Cohetes
      Fernando Alonso | Asturias
      Lady Gaga | Disfraz
      David Broncano | Entrevista
      Belén Esteban | Tele
      Michael Jackson | Guante
      Einstein | Lengua
      Picasso | Cubos
      Bob Esponja | Piña
      Papá Noel | Chimenea
      Alejandro Sanz | Corazón
      Pedro Sánchez | Moncloa
      Julio Iglesias | Y lo sabes
      Aitana | Concursante
      Leo Harlem | Humor
      Quevedo | Canarias
      Mbappé | Velocidad
    `),
  },
  {
    key: 'fiesta',
    label: 'De fiesta',
    emoji: '🍻',
    words: w(`
      Resaca | Domingo
      Karaoke | Micrófono
      Botellón | Parque
      Chupito | Garganta
      Despedida de soltero | Disfraz
      Nochevieja | Uvas
      Ibiza | Isla
      Afterparty | Amanecer
      Kalimotxo | Mezcla
      Portero | Puerta
      Reggaetón | Perreo
      Guardarropa | Abrigo
      Fiestas del pueblo | Verbena
      Taxi | Vuelta
      Ligar | Mirada
      Pulsera | VIP
      Barra libre | Peligro
      Cubata | Vaso
      Bocata de madrugada | Hambre
      Cumpleaños | Velas
      Boda | Baile
      Discoteca | Cola
      Cerveza | Caña
      Tinto de verano | Terraza
      Juego de beber | Ronda
    `),
  },
];

// ---------- Palabras del grupo (bromas internas), guardadas en este móvil ----------
const CUSTOM_KEY = 'dc:impostor-custom';
export const loadCustomWords = (): WordEntry[] => storage.get<WordEntry[]>(CUSTOM_KEY, []);
export const saveCustomWords = (list: WordEntry[]) => storage.set(CUSTOM_KEY, list);
export const customCategory = (words: WordEntry[]): WordCategory => ({ key: 'grupo', label: 'Del grupo', emoji: '🤫', words });

// ---------- Ajustes y reparto ----------
export interface ImpostorSettings {
  players: string[];
  impostors: number;
  categories: string[];
  /** El impostor ve una pista (palabra relacionada). */
  hint: boolean;
  /** El impostor ve la categoría. */
  showCategory: boolean;
  /** Un impostor pillado puede adivinar la palabra para ganar igualmente. */
  lastChance: boolean;
  /** Segundos por pista (0 = sin tiempo). */
  timer: number;
  /** Ronda trampa: a veces no hay impostor (todos tienen la palabra). */
  chaos: boolean;
}

export const DEFAULT_SETTINGS: ImpostorSettings = {
  players: [],
  impostors: 1,
  categories: ['pena', 'comida', 'zaragoza', 'animales', 'lugares', 'objetos', 'fiesta'],
  hint: true,
  showCategory: false,
  lastChance: true,
  timer: 0,
  chaos: false,
};

/** Máximo de impostores para que tenga gracia: siempre menos que la mitad. */
export const maxImpostors = (players: number) => Math.max(1, Math.floor((players - 1) / 2));

export interface Deal {
  word: string;
  hint: string;
  category: WordCategory;
  impostors: string[];
  /** Orden de turnos de pistas (empieza el primero). */
  order: string[];
}

export function deal(settings: ImpostorSettings, pool: WordCategory[], recent: readonly string[] = [], rng?: RandomSource): Deal {
  const cats = pool.filter((c) => settings.categories.includes(c.key) && c.words.length);
  const usable = cats.length ? cats : pool.filter((c) => c.words.length);
  const all = usable.flatMap((c) => c.words.map((e) => ({ e, c })));
  // Evita repetir palabras recientes mientras queden otras.
  const fresh = all.filter(({ e }) => !recent.includes(e.word));
  const { e, c } = pickOne(fresh.length ? fresh : all, rng);

  let count = Math.min(settings.impostors, maxImpostors(settings.players.length));
  // Modo caos: 1 de cada 8 rondas no hay impostor.
  if (settings.chaos && pickOne([0, 1, 2, 3, 4, 5, 6, 7], rng) === 0) count = 0;
  const impostors = shuffle(settings.players, rng).slice(0, count);

  // Que el impostor no empiece siempre: si hay alternativa, empieza un no-impostor.
  let order = shuffle(settings.players, rng);
  const firstOk = order.findIndex((p) => !impostors.includes(p));
  if (firstOk > 0) order = [...order.slice(firstOk), ...order.slice(0, firstOk)];

  return { word: e.word, hint: e.hint, category: c, impostors, order };
}

export type Outcome = 'group' | 'impostors' | null;

/** ¿Ha terminado la partida tras expulsar a alguien? */
export function checkOutcome(alive: readonly string[], impostors: readonly string[]): Outcome {
  const imp = alive.filter((p) => impostors.includes(p)).length;
  const rest = alive.length - imp;
  if (imp === 0) return 'group';
  if (imp >= rest) return 'impostors';
  return null;
}

export const RULES: { emoji: string; title: string; text: string }[] = [
  { emoji: '🤫', title: 'Mirad vuestra carta', text: 'Pasaos el móvil. Todos ven la misma palabra secreta menos el impostor, que solo ve «Eres el impostor» (y, si está activado, una pista).' },
  { emoji: '🗣️', title: 'Una palabra cada uno', text: 'Por turnos, cada uno dice UNA palabra relacionada con la secreta. Ni muy obvia (se la regalas al impostor) ni muy rara (parecerás tú el impostor). No se repiten palabras.' },
  { emoji: '🕵️', title: 'El impostor se camufla', text: 'No sabe la palabra: escucha a los demás, deduce y suelta algo que cuele.' },
  { emoji: '🗳️', title: 'Debate y votación', text: 'Tras una o varias rondas, discutid y señalad todos a la vez a un sospechoso. El más votado queda expulsado.' },
  { emoji: '🏆', title: 'Quién gana', text: 'Si expulsáis a todos los impostores, gana el grupo. Si los impostores llegan a ser tantos como el resto, ganan ellos. Con «Última oportunidad», un impostor pillado gana igualmente si adivina la palabra.' },
];
