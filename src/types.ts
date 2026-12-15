export interface WordTranslation {
  translation: string;
  type: string;
}

export interface Phrase {
  phrase: string;
  translation: string;
}

export interface WordData {
  word: string;
  translations: WordTranslation[];
  phrases: Phrase[];
}
