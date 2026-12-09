import { VOICE_SCENARIO_PREFIX, VOICE_TOPICS, type VoiceTopicKey } from "@/lib/ai-practice";

/*
 * Luna's topics: what each one is about (for the model), her fixed first line
 * (no model call) and the goals she works through. Luna follows the student's
 * lead but comes back to the goals still open, and says goodbye when they are
 * all covered.
 */

export type VoiceGoal = { key: string; goal: string };

type TopicSetup = {
  about: string;
  opening: string;
  goals: VoiceGoal[];
  /**
   * Role-play games: Luna plays this character instead of being herself, and
   * the goals are clues she reveals when the student asks the right question.
   */
  persona?: string;
};

export const VOICE_TOPIC_SETUP: Record<VoiceTopicKey, TopicSetup> = {
  intro: {
    about: "getting to know the student",
    opening: "Quiero conocerte: ¿cómo te llamas y de dónde eres?",
    goals: [
      { key: "name", goal: "their name and where they are from" },
      { key: "work", goal: "what they do (work or studies)" },
      { key: "hobbies", goal: "their hobbies or free time" },
      { key: "spanish", goal: "why they are learning Spanish" },
    ],
  },
  daily: {
    about: "the student's daily routine",
    opening: "Hoy hablamos de tu día a día. ¿Cómo es un día normal para ti?",
    goals: [
      { key: "morning", goal: "their morning routine" },
      { key: "work", goal: "what they do during the day" },
      { key: "evening", goal: "what they do in the evening" },
      { key: "weekend", goal: "how their weekend is different" },
    ],
  },
  food: {
    about: "food, cooking and restaurants",
    opening: "Hoy hablamos de comida. ¿Cuál es tu comida favorita?",
    goals: [
      { key: "favorite", goal: "their favorite food and why" },
      { key: "cooking", goal: "whether they cook and what" },
      { key: "restaurant", goal: "a restaurant or meal they remember" },
      { key: "try", goal: "a food they would like to try" },
    ],
  },
  travel: {
    about: "travel and places",
    opening: "Hoy hablamos de viajes. ¿Cuál es el mejor lugar que has visitado?",
    goals: [
      { key: "best", goal: "the best place they visited and why" },
      { key: "story", goal: "something that happened on a trip (past tense)" },
      { key: "style", goal: "how they like to travel" },
      { key: "next", goal: "where they want to go next" },
    ],
  },
  family: {
    about: "the student's family",
    opening: "Hoy hablamos de tu familia. Cuéntame, ¿cómo es tu familia?",
    goals: [
      { key: "members", goal: "who is in their family" },
      { key: "describe", goal: "what one family member is like" },
      { key: "together", goal: "what they do together" },
      { key: "tradition", goal: "a family tradition or memory" },
    ],
  },
  job: {
    about: "a practice job interview where you are the interviewer",
    opening:
      "Hoy practicamos una entrevista de trabajo y yo seré la entrevistadora. Para empezar, ¿me puedes contar un poco sobre ti?",
    goals: [
      { key: "about", goal: "a short introduction of the candidate" },
      { key: "experience", goal: "their work experience" },
      { key: "strengths", goal: "their strengths" },
      { key: "why", goal: "why they want this job" },
      { key: "questions", goal: "whether they have a question for you" },
    ],
  },
  detective: {
    about: "a detective role-play: the student interrogates you about a painting stolen from a museum",
    persona: [
      "You play Sofía Ramírez, the guide of the Museo de Antigua (Guatemala), in a detective game.",
      "Last night the painting «El volcán» disappeared from the museum. You stole it, but you deny it and act calm and a little nervous.",
      "Your story: you closed the museum doors last night and left at 8:30 pm, alone, carrying a big black bag (you say it had maps for tourists).",
      "Only you and the director have the keys to the gallery; the director was traveling in Mexico.",
    ].join(" "),
    opening:
      "Hoy juego a ser Sofía, la guía del Museo de Antigua, y tú eres el detective. Anoche desapareció la pintura «El volcán». Hazme preguntas en español para descubrir la verdad. … Buenas tardes, detective. ¿En qué le puedo ayudar?",
    goals: [
      { key: "where", goal: "where you were last night: in the museum, closing the doors" },
      { key: "time", goal: "what time you left: at eight thirty (a las ocho y media)" },
      { key: "alone", goal: "whether someone was with you: no, you were alone" },
      { key: "bag", goal: "what you carried when you left: a big black bag (with maps, you claim)" },
      { key: "keys", goal: "who has the gallery keys: only you and the director, who was in Mexico" },
      { key: "confession", goal: "your confession: only once the student accuses you using the bag or the keys as evidence, admit the painting is in your bag" },
    ],
  },
};

/** Goals for a topic the student wrote. */
const CUSTOM_GOALS: VoiceGoal[] = [
  { key: "what", goal: "what the topic means to them" },
  { key: "experience", goal: "a personal experience about it" },
  { key: "opinion", goal: "their opinion or feelings about it" },
  { key: "future", goal: "a plan or recommendation about it" },
];

export const isVoiceTopic = (key: string): key is VoiceTopicKey => key in VOICE_TOPIC_SETUP;

/** Goals for a voice conversation from its `scenario` (`luna-<key>` or `luna-custom`). */
export function voiceGoals(scenario: string): VoiceGoal[] {
  const key = scenario.startsWith(VOICE_SCENARIO_PREFIX) ? scenario.slice(VOICE_SCENARIO_PREFIX.length) : "";
  return isVoiceTopic(key) ? VOICE_TOPIC_SETUP[key].goals : CUSTOM_GOALS;
}

/** The character Luna plays in a role-play game, or null for her usual practice. */
export function voicePersona(scenario: string): string | null {
  const key = scenario.startsWith(VOICE_SCENARIO_PREFIX) ? scenario.slice(VOICE_SCENARIO_PREFIX.length) : "";
  return isVoiceTopic(key) ? (VOICE_TOPIC_SETUP[key].persona ?? null) : null;
}

export const VOICE_EMOJI = "🎙️";

export function voiceEmoji(scenario: string) {
  return VOICE_TOPICS.find((topic) => `${VOICE_SCENARIO_PREFIX}${topic.key}` === scenario)?.emoji ?? VOICE_EMOJI;
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "";

/** Luna's fixed lines (Spanish, no model call). */
export function voiceOpening(name: string, line: string, options?: { greetWithName?: boolean }) {
  const greetWithName = options?.greetWithName ?? false;
  return `¡Hola${greetWithName && name ? `, ${name}` : ""}! Soy Luna. Vamos a practicar español hablando, con calma. ${line}`;
}
export const customOpening = (topic: string) =>
  `Hoy vamos a conversar sobre «${topic}». Para empezar, ¿qué me puedes contar de este tema?`;

/** First topic line when we already know the student's name from their profile. */
export function voiceTopicOpening(preset: VoiceTopicKey | null, customTopic: string, studentName: string) {
  if (!preset) return customOpening(customTopic);
  if (preset === "intro" && studentName) {
    return "Cuéntame, ¿de dónde eres?";
  }
  return VOICE_TOPIC_SETUP[preset].opening;
}

export function initialVoiceNotes(studentName: string, preset: VoiceTopicKey | null): string {
  if (!studentName) return "";
  const base = `El estudiante se llama ${studentName}.`;
  return preset === "intro" ? `${base} No preguntes su nombre; solo falta saber de dónde es.` : base;
}

const INTRO_ABOUT = VOICE_TOPIC_SETUP.intro.about;

/** Goals text for the model (intro + profile name: never ask their name again). */
export function voiceGoalsLine(
  goals: VoiceGoal[],
  covered: string[],
  topicAbout: string,
  studentName: string,
) {
  return goals
    .map((item) => {
      let goal = item.goal;
      if (topicAbout === INTRO_ABOUT && item.key === "name" && studentName) {
        goal = "where they are from (you already know their name — do not ask their name)";
      }
      return `${item.key}: ${goal}${covered.includes(item.key) ? " [done]" : ""}`;
    })
    .join("; ");
}
export const voiceClosing = (name: string) =>
  `¡Muchas gracias${name ? `, ${name}` : ""}! Lo hiciste muy bien. Dame un momento para preparar tu informe.`;
