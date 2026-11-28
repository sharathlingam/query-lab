import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import whatIsAggregation from './lessons/01-what-is-aggregation.md?raw';
import basicAggregation from './lessons/02-basic-aggregation.md?raw';
import groupingData from './lessons/03-grouping-data.md?raw';
import groupingAndFiltering from './lessons/04-grouping-and-filtering.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'aggregate-functions',
  number: 6,
  title: 'Aggregate Functions',
  summary: 'Summarise data with COUNT, SUM, AVG, GROUP BY and HAVING.',
  lessons: [
    { slug: 'what-is-aggregation', title: 'What is Aggregation?', minutes: 10, body: whatIsAggregation },
    { slug: 'basic-aggregation', title: 'Basic Aggregation', minutes: 12, body: basicAggregation },
    { slug: 'grouping-data', title: 'Grouping Data', minutes: 14, body: groupingData },
    { slug: 'grouping-and-filtering', title: 'Grouping and Filtering', minutes: 13, body: groupingAndFiltering },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
