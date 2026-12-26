/** What a lesson mostly is. Shown as a small tag on the course map. An article is for reading, with no questions or lab. */
export type LessonKind = "lesson" | "article" | "lab" | "project" | "checkpoint";

export type LessonMeta = {
  /** URL segment, unique within its chapter. Also the folder name under content/<chapter>/. */
  slug: string;
  title: string;
  /** One sentence: what the learner will be able to do or understand. */
  summary: string;
  /** Honest estimate of minutes to complete. */
  minutes: number;
  kind?: LessonKind;
  /** True when the lesson has an optional real-hardware part. */
  hardware?: boolean;
};

export type ChapterMeta = {
  /** URL segment and folder name under content/. */
  slug: string;
  title: string;
  /** One or two sentences on what the chapter is about. */
  summary: string;
  /** "After this chapter you can ..." */
  outcome: string;
  lessons: LessonMeta[];
};

/** A part of a long course that ends at a sensible place to stop. */
export type CourseLevel = {
  title: string;
  summary: string;
  /** Who can stop at the end of it. */
  stop: string;
  /** Slug of its first chapter. It runs until the next level starts. */
  first: string;
};

export type Course = {
  /** URL segment of the course's own page, /courses/<slug>. */
  slug: string;
  /** One word for it, for labels: "Robotics". */
  name: string;
  title: string;
  summary: string;
  levels?: CourseLevel[];
  chapters: ChapterMeta[];
};

export type LessonRef = {
  id: string;
  href: string;
  course: Course;
  chapter: ChapterMeta;
  lesson: LessonMeta;
  /** 1-based positions, for labels like "2.3". */
  chapterNumber: number;
  lessonNumber: number;
  /** Position in its course, 0-based. */
  index: number;
};
