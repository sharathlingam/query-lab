import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import whatAreThey from './lessons/01-what-are-they.md?raw';
import stringFunctions from './lessons/02-string-functions.md?raw';
import numericFunctions from './lessons/03-numeric-functions.md?raw';
import dateFunctions from './lessons/04-date-functions.md?raw';
import conversionFunctions from './lessons/05-conversion-functions.md?raw';
import logicalFunctions from './lessons/06-logical-functions.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'scalar-functions',
  number: 7,
  title: 'Scalar Functions',
  summary: 'Transform values with string, numeric, date, conversion and logical functions.',
  lessons: [
    { slug: 'what-are-they', title: 'What are they?', minutes: 10, body: whatAreThey },
    { slug: 'string-functions', title: 'String Functions', minutes: 14, body: stringFunctions },
    { slug: 'numeric-functions', title: 'Numeric Functions', minutes: 13, body: numericFunctions },
    { slug: 'date-functions', title: 'Date Functions', minutes: 15, body: dateFunctions },
    { slug: 'conversion-functions', title: 'Conversion Functions', minutes: 12, body: conversionFunctions },
    { slug: 'logical-functions', title: 'Logical Functions', minutes: 13, body: logicalFunctions },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
