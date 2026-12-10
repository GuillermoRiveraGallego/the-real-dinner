/**
 * Juegos de sobremesa (un solo móvil): La Bomba, En la frente, El Termómetro,
 * Palabra prohibida y Stop. Aquí van los datos y la lógica pura; las pantallas, en pages/games.
 */
import { pickOne, randomInt, shuffle, type RandomSource } from './random';
import { storage } from './storage';

// ---------- Utilidades comunes ----------

/** Saca `n` elementos evitando los usados hace poco (se recuerdan en el móvil). */
export function drawFresh<T>(items: readonly T[], id: (t: T) => string, recentKey: string, n = 1, rng?: RandomSource): T[] {
  const recent = new Set(storage.get<string[]>(recentKey, []));
  let pool = items.filter((t) => !recent.has(id(t)));
  if (pool.length < n) pool = items.slice();
  const picked = shuffle(pool, rng).slice(0, n);
  const memory = Math.floor(items.length * 0.7);
  storage.set(recentKey, [...picked.map(id), ...recent].slice(0, memory));
  return picked;
}

/** Puestos a partir de puntos (empates comparten puesto: 1, 1, 3…). */
export function placesFromScores(scores: Record<string, number>, higherIsBetter = true): { name: string; place: number; score: number }[] {
  const rows = Object.entries(scores).map(([name, score]) => ({ name, score }));
  rows.sort((a, b) => (higherIsBetter ? b.score - a.score : a.score - b.score));
  return rows.map((r) => ({ ...r, place: rows.findIndex((x) => x.score === r.score) + 1 }));
}

/** Reparte jugadores en dos equipos al azar (el primero se lleva el impar). */
export function splitTeams(players: readonly string[], rng?: RandomSource): [string[], string[]] {
  const s = shuffle(players, rng);
  const half = Math.ceil(s.length / 2);
  return [s.slice(0, half), s.slice(half)];
}

// ---------- 💣 La Bomba ----------

export const BOMB_TOPICS = [
  'Marcas de coche',
  'Cosas que hay en una nevera',
  'Países de Europa',
  'Frutas',
  'Animales que viven en el agua',
  'Futbolistas',
  'Equipos de fútbol',
  'Series de televisión',
  'Películas de animación',
  'Cantantes o grupos españoles',
  'Cosas que hay en un baño',
  'Palabras que acaban en -ción',
  'Profesiones',
  'Instrumentos musicales',
  'Deportes',
  'Cosas rojas',
  'Cosas que vuelan',
  'Capitales del mundo',
  'Bebidas',
  'Ingredientes de pizza',
  'Tapas de bar',
  'Partes del cuerpo',
  'Prendas de ropa',
  'Marcas de ropa',
  'Apps del móvil',
  'Superhéroes',
  'Personajes de dibujos animados',
  'Pueblos y ciudades de Aragón',
  'Sitios de Zaragoza',
  'Cosas de playa',
  'Cosas de Navidad',
  'Colores',
  'Juegos de mesa',
  'Videojuegos',
  'Razas de perro',
  'Verduras',
  'Postres',
  'Cosas de oficina',
  'Herramientas',
  'Cosas que se enchufan',
  'Cosas redondas',
  'Cosas que se pueden romper',
  'Palabras en inglés que usamos',
  'Marcas de cerveza',
  'Cócteles y combinados',
  'Cosas de gimnasio',
  'Nombres de chica',
  'Nombres de chico',
  'Cosas del supermercado',
  'Asignaturas del cole',
  'Medios de transporte',
  'Cosas del espacio',
  'Monumentos famosos',
  'Cosas que dan miedo',
  'Cosas que huelen bien',
  'Planes de verano',
  'Programas de la tele',
  'Muebles',
  'Electrodomésticos',
  'Cadenas de comida rápida',
  'Tiendas de un centro comercial',
  'Palabras que empiezan por «des»',
  'Palabras con «rr»',
  'Verbos acabados en -ar',
  'Cosas que llevas en la cartera',
  'Cosas de una boda',
  'Personajes de películas',
  'Islas',
  'Cosas que se hacen con las manos',
  'Cosas de un hospital',
  'Cosas pegajosas',
  'Cosas que hay en un parque',
];

export const BOMB_SYLLABLES = ['TA', 'CO', 'MA', 'PE', 'LO', 'RA', 'TE', 'CA', 'SO', 'PA', 'NA', 'RO', 'TO', 'LA', 'DO', 'MI', 'CHA', 'BRA', 'TRE', 'GUE', 'ON', 'ES', 'AR', 'EN', 'IL', 'BO', 'GA', 'TI', 'CI', 'FU'];

export type BombMode = 'topics' | 'syllables' | 'mix';
export type FuseLength = 'short' | 'normal' | 'long';

export const FUSE_RANGE: Record<FuseLength, [number, number]> = {
  short: [10, 25],
  normal: [18, 45],
  long: [30, 70],
};

export interface BombPrompt {
  kind: 'topic' | 'syllable';
  text: string;
}

export function drawBombPrompt(mode: BombMode, rng?: RandomSource): BombPrompt {
  const kind = mode === 'mix' ? (randomInt(3, rng) === 0 ? 'syllable' : 'topic') : mode === 'topics' ? 'topic' : 'syllable';
  if (kind === 'syllable') return { kind, text: pickOne(BOMB_SYLLABLES, rng) };
  return { kind, text: drawFresh(BOMB_TOPICS, (t) => t, 'dc:bomb-recent', 1, rng)[0] };
}

/** Duración secreta de la mecha, en milisegundos. */
export function fuseMs(len: FuseLength, rng?: RandomSource): number {
  const [a, b] = FUSE_RANGE[len];
  return (a + randomInt(b - a + 1, rng)) * 1000;
}

// ---------- 🌡️ El Termómetro ----------

export const SPECTRUMS: [string, string][] = [
  ['Frío', 'Caliente'],
  ['Cutre', 'Pijo'],
  ['Sano', 'Insano'],
  ['Aburrido', 'Divertido'],
  ['Infravalorado', 'Sobrevalorado'],
  ['Fácil', 'Difícil'],
  ['Barato', 'Caro'],
  ['Para niños', 'Para adultos'],
  ['Feo', 'Bonito'],
  ['Inútil', 'Útil'],
  ['Asqueroso', 'Delicioso'],
  ['Relajante', 'Estresante'],
  ['Antiguo', 'Moderno'],
  ['Diminuto', 'Enorme'],
  ['Normal', 'Rarísimo'],
  ['Silencioso', 'Ruidoso'],
  ['Blando', 'Duro'],
  ['Ligero', 'Pesado'],
  ['Seguro', 'Peligroso'],
  ['Triste', 'Alegre'],
  ['Lento', 'Rápido'],
  ['Plan de lunes', 'Plan de sábado'],
  ['Ropa de estar por casa', 'Ropa de boda'],
  ['Hortera', 'Elegante'],
  ['Mal regalo', 'Buen regalo'],
  ['Desayuno', 'Cena'],
  ['De verano', 'De invierno'],
  ['Olvidable', 'Legendario'],
  ['Mala película', 'Peliculón'],
  ['Comida de dieta', 'Comida trampa'],
  ['Natural', 'Artificial'],
  ['Nada romántico', 'Muy romántico'],
  ['Mala primera cita', 'Primera cita perfecta'],
  ['Huele fatal', 'Huele de maravilla'],
  ['Superpoder inútil', 'Superpoder top'],
  ['Fácil de dibujar', 'Imposible de dibujar'],
  ['Lo hace cualquiera', 'Hace falta valor'],
  ['Típico de abuelo', 'Típico de adolescente'],
  ['Nada zaragozano', 'Muy zaragozano'],
  ['Nada español', 'Muy español'],
  ['Música para dormir', 'Música para darlo todo'],
  ['Aburrido de ver', 'Emocionante de ver'],
  ['Pasado de moda', 'De moda'],
  ['Mascota horrible', 'Mascota ideal'],
  ['Mal nombre de perro', 'Nombre de perro perfecto'],
  ['Mal sitio para vivir', 'Sitio ideal para vivir'],
  ['Marca blanca', 'Producto premium'],
  ['Cosa de pueblo', 'Cosa de ciudad'],
  ['Inofensivo', 'Letal'],
  ['Comida de diario', 'Comida de celebración'],
  ['Habilidad inútil', 'Habilidad imprescindible'],
  ['Mal invento', 'Gran invento'],
  ['Película para llorar', 'Película para reír'],
  ['Juguete aburrido', 'Juguete brutal'],
  ['Trabajo tranquilo', 'Trabajo estresante'],
  ['Viaje barato', 'Viaje de lujo'],
];

/** Bandas de puntuación (distancia máxima al objetivo → puntos). */
export const THERMO_BANDS: { within: number; points: number }[] = [
  { within: 4, points: 4 },
  { within: 10, points: 3 },
  { within: 17, points: 2 },
];

export function thermoPoints(target: number, guess: number): number {
  const d = Math.abs(target - guess);
  return THERMO_BANDS.find((b) => d <= b.within)?.points ?? 0;
}

/** Objetivo en [8, 92] para que las bandas quepan en el dial. */
export const thermoTarget = (rng?: RandomSource) => 8 + randomInt(85, rng);

export const drawSpectrum = (rng?: RandomSource) => drawFresh(SPECTRUMS, (s) => s.join('|'), 'dc:thermo-recent', 1, rng)[0];

// ---------- 🚫 Palabra prohibida ----------

export interface TabooCard {
  word: string;
  banned: string[];
}

const TABOO_RAW = `
Paella: arroz, Valencia, sartén, domingo
Fútbol: balón, gol, portero, partido
Playa: arena, mar, sol, toalla
Navidad: diciembre, regalos, árbol, Papá Noel
Pizza: Italia, queso, horno, masa
Cumpleaños: tarta, velas, años, felicidades
Móvil: teléfono, llamar, pantalla, WhatsApp
Hospital: médico, enfermo, urgencias, cama
Avión: volar, piloto, aeropuerto, viaje
Café: taza, leche, despertar, cafeína
Perro: ladrar, mascota, gato, pasear
Boda: novios, casarse, iglesia, anillo
Cerveza: caña, beber, bar, espuma
Gimnasio: pesas, ejercicio, músculo, entrenar
Lluvia: agua, paraguas, nube, mojar
Dentista: dientes, boca, muela, caries
Netflix: serie, película, ver, suscripción
Tortilla: huevo, patata, cebolla, sartén
Zaragoza: Pilar, Aragón, Ebro, ciudad
Ebro: río, Zaragoza, agua, puente
Cine: película, palomitas, pantalla, entrada
Vacaciones: verano, viaje, descanso, trabajo
Examen: estudiar, nota, aprobar, profesor
Selfie: foto, móvil, cara, Instagram
Resaca: beber, dolor, cabeza, domingo
Karaoke: cantar, micrófono, canción, letra
Supermercado: comprar, carro, caja, comida
Policía: ladrón, multa, coche, ley
Bombero: fuego, apagar, manguera, camión
Fantasma: miedo, sábana, muerto, casa
Vampiro: sangre, colmillos, Drácula, noche
Pirata: barco, tesoro, parche, loro
Astronauta: espacio, Luna, cohete, NASA
Reloj: hora, tiempo, muñeca, agujas
Espejo: reflejo, mirar, cristal, baño
Nieve: frío, blanco, invierno, esquiar
Luna: noche, cielo, astronauta, llena
Tren: vías, estación, AVE, viaje
Bicicleta: pedales, ruedas, montar, casco
Guitarra: cuerdas, música, tocar, instrumento
Piano: teclas, música, tocar, instrumento
Chocolate: cacao, dulce, marrón, tableta
Helado: frío, verano, cucurucho, sabor
Jamón: cerdo, ibérico, loncha, pata
Vino: uva, tinto, copa, botella
Gato: maullar, mascota, perro, bigotes
Abuela: nieto, mayor, familia, madre
Bebé: llorar, pañal, niño, pequeño
Mudanza: cajas, casa, piso, cambiar
Alquiler: piso, pagar, mes, casero
Jefe: trabajo, mandar, empresa, oficina
Lunes: semana, día, domingo, odiar
Despertador: sonar, mañana, dormir, alarma
Ducha: agua, baño, lavar, jabón
Pijama: dormir, noche, ropa, cama
Gafas: ver, ojos, cristales, miopía
Paraguas: lluvia, abrir, mojar, agua
Taxi: coche, conductor, pagar, Uber
Discoteca: bailar, música, noche, copas
Ordenador: teclado, pantalla, ratón, portátil
Instagram: foto, red social, seguidores, historias
TikTok: vídeo, baile, red social, app
Barbacoa: carne, fuego, brasas, verano
Camping: tienda, campo, dormir, saco
Montaña: subir, cima, nieve, alta
Huevo: gallina, yema, clara, freír
Pan: barra, panadería, harina, tostada
Queso: leche, vaca, ratón, curado
Tenis: raqueta, pelota, Nadal, red
Baloncesto: canasta, balón, NBA, botar
Piscina: nadar, agua, bañador, verano
Mus: cartas, envido, órdago, pareja
Póker: cartas, fichas, apostar, farol
Ajedrez: rey, reina, tablero, jaque
Lotería: número, premio, Navidad, boleto
Hucha: dinero, ahorrar, cerdito, monedas
Regalo: envolver, cumpleaños, sorpresa, dar
Tatuaje: tinta, piel, aguja, dibujo
Peluquería: pelo, cortar, tijeras, peinado
Barba: pelo, cara, afeitar, hombre
Maquillaje: cara, pintar, labios, ojos
Zapatillas: pies, deporte, Nike, correr
Sofá: sentarse, salón, siesta, tele
Siesta: dormir, tarde, sofá, comer
Microondas: calentar, cocina, comida, minutos
Nevera: frío, cocina, comida, hielo
Semáforo: rojo, verde, coche, cruzar
Gasolina: coche, gasolinera, llenar, diésel
Atasco: coches, tráfico, carretera, hora
Multa: policía, pagar, aparcar, velocidad
Wifi: internet, contraseña, conexión, router
Contraseña: secreta, clave, entrar, olvidar
Ikea: muebles, montar, sueco, albóndigas
Cuñado: familia, hermano, Navidad, sabelotodo
Suegra: madre, pareja, familia, marido
Ascensor: subir, bajar, piso, botón
Coche: conducir, ruedas, carnet, volante
Autoescuela: carnet, conducir, profesor, examen
Nochevieja: año, uvas, campanadas, diciembre
Reyes Magos: regalos, enero, camellos, Melchor
Carnaval: disfraz, febrero, Cádiz, fiesta
Halloween: calabaza, disfraz, miedo, octubre
San Valentín: amor, febrero, pareja, regalo
Patatas bravas: salsa, picante, tapa, freír
Croqueta: jamón, bechamel, freír, tapa
Kebab: carne, turco, pan, noche
Hamburguesa: carne, pan, McDonald's, queso
Sushi: japonés, arroz, pescado, palillos
Mosquito: picar, verano, sangre, insecto
Araña: patas, tela, insecto, miedo
Volcán: lava, montaña, erupción, fuego
Dinosaurio: extinto, Jurassic, grande, fósil
Robot: máquina, metal, inteligencia, futuro
Mago: trucos, varita, chistera, magia
Payaso: circo, nariz, risa, maquillaje
Circo: payaso, carpa, malabares, animales
Castillo: rey, princesa, torre, muralla
Princesa: rey, corona, castillo, Disney
Bruja: escoba, magia, sombrero, Halloween
Sirena: mar, cola, pez, Ariel
Abeja: miel, picar, insecto, panal
Pingüino: frío, ave, hielo, blanco y negro
Elefante: trompa, grande, colmillos, África
Jirafa: cuello, alta, manchas, África
Tiburón: mar, dientes, pez, peligroso
Mono: plátano, selva, saltar, animal
Caracol: lento, concha, babas, comer
Patinete: ruedas, eléctrico, calle, ir
Tirolina: cable, colgar, deslizar, aventura
Ola: mar, surf, agua, playa
Sombrero: cabeza, sol, cubrir, ala
Bigote: pelo, labio, cara, afeitar
Cola: fila, esperar, gente, turno
`;

export const TABOO_CARDS: TabooCard[] = TABOO_RAW.trim()
  .split('\n')
  .map((l) => {
    const [word, rest] = l.split(':');
    return { word: word.trim(), banned: rest.split(',').map((x) => x.trim()) };
  });

export const drawTaboo = (rng?: RandomSource): TabooCard => drawFresh(TABOO_CARDS, (c) => c.word, 'dc:taboo-recent', 1, rng)[0];

// ---------- ✋ Stop ----------

export const STOP_CATEGORIES = [
  'Nombre',
  'Apellido',
  'Comida',
  'País o ciudad',
  'Animal',
  'Color',
  'Marca',
  'Objeto',
  'Profesión',
  'Fruta o verdura',
  'Deporte',
  'Famoso/a',
  'Película o serie',
  'Cantante o grupo',
  'Prenda de ropa',
  'Parte del cuerpo',
  'Cosa de casa',
  'Bebida',
  'Equipo de fútbol',
  'Verbo',
  'Algo que da miedo',
  'Algo de playa',
  'Instrumento',
  'Personaje de ficción',
  'Pueblo de España',
  'Postre',
  'Juego o videojuego',
  'Medio de transporte',
  'Algo que se rompe',
  'Insecto o bicho',
];

export const STOP_EASY_LETTERS = 'ABCDEFGHIJLMNOPRSTUV'.split('');
export const STOP_HARD_LETTERS = ['K', 'Ñ', 'Q', 'W', 'X', 'Y', 'Z'];
export const STOP_CLASSIC = ['Nombre', 'Apellido', 'Comida', 'País o ciudad', 'Animal', 'Color', 'Objeto', 'Marca'];

export function drawStopLetter(used: readonly string[], hard: boolean, rng?: RandomSource): string {
  const all = hard ? [...STOP_EASY_LETTERS, ...STOP_HARD_LETTERS] : STOP_EASY_LETTERS;
  const fresh = all.filter((l) => !used.includes(l));
  return pickOne(fresh.length ? fresh : all, rng);
}

export function drawStopCategories(n: number, classic: boolean, rng?: RandomSource): string[] {
  if (classic) return STOP_CLASSIC.slice(0, n);
  return shuffle(STOP_CATEGORIES, rng).slice(0, n);
}

/** Reparto clásico: 10 si es única, 5 si alguien la repite, 0 si está en blanco o no vale. */
export const STOP_POINTS = [0, 5, 10] as const;
