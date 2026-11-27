export interface Option {
  key: string;
  text: string;
}
export interface Question {
  id: string;
  course: string;
  chapter: string;
  type: string;
  number?: number | string;
  question: string;
  options?: Option[];
  answer?: string;
  explanation?: string;
  source?: string | unknown;
  sources?: {
    file: string;
    page?: number;
    number?: string | number;
    section?: string;
  }[];
  needsReview?: boolean;
  needs_review?: boolean;
  answerStatus?: string;
  answer_status?: string;
  reviewStatus?: string | unknown;
  reviewIssues?: string[];
}
export interface Chapter {
  name: string;
  questions: Question[];
}
export interface Course {
  name: string;
  chapters: Chapter[];
}
export interface QuestionBank {
  version?: string;
  courses: Course[];
}
export interface Note {
  text?: string;
  ai_text?: string;
  images?: { name: string; dataUrl: string }[];
}
export interface TestProgress {
  question_ids: string[];
  answers: Record<string, string | string[]>;
  current_page: number;
  page_size: number;
  mode: string;
  created_at: string;
  submitted?: boolean;
}
