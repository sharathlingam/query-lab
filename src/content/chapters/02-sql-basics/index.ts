import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import selectFundamentals from './lessons/01-select-fundamentals.md?raw';
import aliasesAndConstants from './lessons/02-aliases-and-constants.md?raw';
import expressionsInSelect from './lessons/03-expressions-in-select.md?raw';
import selectingDistinct from './lessons/04-selecting-distinct-values.md?raw';
import filteringWithWhere from './lessons/05-filtering-with-where.md?raw';
import sortingWithOrderBy from './lessons/06-sorting-with-order-by.md?raw';
import limitingResults from './lessons/07-limiting-results-with-limit.md?raw';
import handlingNull from './lessons/08-handling-null-values.md?raw';
import comments from './lessons/09-comments.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'sql-basics',
  number: 2,
  title: 'SQL Basics',
  summary: 'Write real queries: choose and compute columns, filter, de-duplicate, sort, paginate and handle NULL correctly.',
  lessons: [
    { slug: 'select-fundamentals', title: 'SELECT Fundamentals', minutes: 10, body: selectFundamentals },
    { slug: 'aliases-and-constants', title: 'Aliases and Constants', minutes: 9, body: aliasesAndConstants },
    { slug: 'expressions-in-select', title: 'Expressions in SELECT', minutes: 12, body: expressionsInSelect },
    { slug: 'selecting-distinct-values', title: 'Selecting DISTINCT Values', minutes: 9, body: selectingDistinct },
    { slug: 'filtering-with-where', title: 'Filtering with WHERE', minutes: 14, body: filteringWithWhere },
    { slug: 'sorting-with-order-by', title: 'Sorting with ORDER BY', minutes: 13, body: sortingWithOrderBy },
    { slug: 'limiting-results-with-limit', title: 'Limiting Results with LIMIT', minutes: 11, body: limitingResults },
    { slug: 'handling-null-values', title: 'Handling NULL Values', minutes: 14, body: handlingNull },
    { slug: 'comments', title: 'Comments', minutes: 9, body: comments },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
