import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import whatAreSubqueries from './lessons/01-what-are-subqueries.md?raw';
import correlatedSubqueries from './lessons/02-correlated-subqueries.md?raw';
import commonTableExpressions from './lessons/03-common-table-expressions.md?raw';
import recursiveCtes from './lessons/04-recursive-ctes.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'subqueries-and-ctes',
  number: 8,
  title: 'Subqueries and CTEs',
  summary: 'Break hard problems into steps with subqueries and common table expressions.',
  lessons: [
    { slug: 'what-are-subqueries', title: 'What are Subqueries?', minutes: 14, body: whatAreSubqueries },
    { slug: 'correlated-subqueries', title: 'Correlated Subqueries', minutes: 14, body: correlatedSubqueries },
    { slug: 'common-table-expressions', title: 'Common Table Expressions', minutes: 14, body: commonTableExpressions },
    { slug: 'recursive-ctes', title: 'Recursive CTEs', minutes: 16, body: recursiveCtes },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
