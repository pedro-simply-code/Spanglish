/** "Lluvia de palabras": starter words for students with a short vocabulary list. */

export type RainWord = { term: string; translation: string };

/** Fewer of the student's own words than this and the starter words fill in. */
export const MIN_OWN_WORDS = 12;

export const STARTER_WORDS: RainWord[] = [
  { term: "la casa", translation: "house" },
  { term: "el perro", translation: "dog" },
  { term: "el gato", translation: "cat" },
  { term: "el agua", translation: "water" },
  { term: "la comida", translation: "food" },
  { term: "el libro", translation: "book" },
  { term: "la escuela", translation: "school" },
  { term: "el trabajo", translation: "work, job" },
  { term: "la familia", translation: "family" },
  { term: "el amigo", translation: "friend" },
  { term: "la ciudad", translation: "city" },
  { term: "el coche", translation: "car" },
  { term: "la mesa", translation: "table" },
  { term: "la silla", translation: "chair" },
  { term: "la ventana", translation: "window" },
  { term: "la puerta", translation: "door" },
  { term: "el sol", translation: "sun" },
  { term: "la lluvia", translation: "rain" },
  { term: "rojo", translation: "red" },
  { term: "azul", translation: "blue" },
  { term: "verde", translation: "green" },
  { term: "grande", translation: "big" },
  { term: "pequeño", translation: "small" },
  { term: "feliz", translation: "happy" },
  { term: "cansado", translation: "tired" },
  { term: "comer", translation: "to eat" },
  { term: "beber", translation: "to drink" },
  { term: "hablar", translation: "to speak" },
  { term: "dormir", translation: "to sleep" },
  { term: "caminar", translation: "to walk" },
  { term: "hoy", translation: "today" },
  { term: "mañana", translation: "tomorrow" },
  { term: "el mercado", translation: "market" },
  { term: "la playa", translation: "beach" },
  { term: "el volcán", translation: "volcano" },
  { term: "el café", translation: "coffee" },
];

/** Words that fit a falling tile: short terms with a translation. */
export function playableWords(words: RainWord[]): RainWord[] {
  return words
    .map((word) => ({ term: word.term.trim(), translation: word.translation.trim() }))
    .filter((word) => word.term && word.translation && word.term.split(/\s+/).length <= 3 && word.translation.length <= 40);
}
