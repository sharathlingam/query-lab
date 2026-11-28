import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import whatAreThey from './lessons/01-what-are-they.md?raw';
import overAndPartitionBy from './lessons/02-over-and-partition-by.md?raw';
import useOfOrderBy from './lessons/03-use-of-order-by.md?raw';
import rankingFunctions from './lessons/04-ranking-functions.md?raw';
import windowFrames from './lessons/05-window-frames.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'window-functions',
  number: 9,
  title: 'Window Functions',
  summary: 'Rankings, running totals and comparisons across rows — without collapsing them.',
  lessons: [
    { slug: 'what-are-they', title: 'What are they?', minutes: 11, body: whatAreThey },
    { slug: 'over-and-partition-by', title: 'OVER and PARTITION BY', minutes: 12, body: overAndPartitionBy },
    { slug: 'use-of-order-by', title: 'Use of ORDER BY', minutes: 12, body: useOfOrderBy },
    { slug: 'ranking-functions', title: 'Ranking Functions', minutes: 15, body: rankingFunctions },
    { slug: 'window-frames', title: 'Window Frames', minutes: 13, body: windowFrames },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
