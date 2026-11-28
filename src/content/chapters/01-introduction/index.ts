import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import basics from './lessons/01-basics-of-databases.md?raw';
import whatIsSql from './lessons/02-what-is-sql.md?raw';
import typesOfQueries from './lessons/03-types-of-queries.md?raw';
import nextSteps from './lessons/04-next-steps.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'introduction',
  number: 1,
  title: 'Introduction',
  summary: 'Get comfortable with database concepts, what SQL is, and how this course works.',
  lessons: [
    { slug: 'basics-of-databases', title: 'Basics of Databases', minutes: 10, body: basics },
    { slug: 'what-is-sql', title: 'What is SQL?', minutes: 9, body: whatIsSql },
    { slug: 'types-of-queries', title: 'Types of Queries', minutes: 10, body: typesOfQueries },
    { slug: 'next-steps', title: 'Next Steps', minutes: 8, body: nextSteps },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
