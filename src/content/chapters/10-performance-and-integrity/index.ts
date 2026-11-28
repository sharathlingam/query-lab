import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import howQueriesExecute from './lessons/01-how-queries-execute.md?raw';
import indexes from './lessons/02-indexes.md?raw';
import transactionsAndAcid from './lessons/03-transactions-and-acid.md?raw';
import triggersAndProcedures from './lessons/04-triggers-and-procedures.md?raw';
import queryOptimization from './lessons/05-query-optimization.md?raw';
import interviewPatterns from './lessons/06-interview-patterns.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'performance-and-integrity',
  number: 10,
  title: 'Performance & Integrity',
  summary: 'Indexes, query plans, transactions, triggers and the patterns interviewers love.',
  lessons: [
    { slug: 'how-queries-execute', title: 'How Queries Execute', minutes: 12, body: howQueriesExecute },
    { slug: 'indexes', title: 'Indexes', minutes: 14, body: indexes },
    { slug: 'transactions-and-acid', title: 'Transactions and ACID', minutes: 14, body: transactionsAndAcid },
    { slug: 'triggers-and-procedures', title: 'Triggers and Stored Procedures', minutes: 15, body: triggersAndProcedures },
    { slug: 'query-optimization', title: 'Query Optimization', minutes: 14, body: queryOptimization },
    { slug: 'interview-patterns', title: 'Interview Patterns', minutes: 16, body: interviewPatterns },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
