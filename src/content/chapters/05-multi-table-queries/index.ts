import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import relationalData from './lessons/01-more-on-relational-data.md?raw';
import relationships from './lessons/02-relationships-and-types.md?raw';
import joins from './lessons/03-joins-in-queries.md?raw';
import selfJoins from './lessons/04-self-joins-and-usecases.md?raw';
import foreignKeys from './lessons/05-foreign-key-constraint.md?raw';
import setOperators from './lessons/06-set-operator-queries.md?raw';
import views from './lessons/07-views-and-virtual-tables.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'multi-table-queries',
  number: 5,
  title: 'Multi-Table Queries',
  summary: 'Combine tables with JOINs, relationships, set operators and views.',
  lessons: [
    { slug: 'more-on-relational-data', title: 'More on Relational Data', minutes: 12, body: relationalData },
    { slug: 'relationships-and-types', title: 'Relationships and Types', minutes: 12, body: relationships },
    { slug: 'joins-in-queries', title: 'JOINs in Queries', minutes: 20, body: joins },
    { slug: 'self-joins-and-usecases', title: 'Self Joins and Usecases', minutes: 12, body: selfJoins },
    { slug: 'foreign-key-constraint', title: 'Foreign Key Constraint', minutes: 15, body: foreignKeys },
    { slug: 'set-operator-queries', title: 'Set Operator Queries', minutes: 12, body: setOperators },
    { slug: 'views-and-virtual-tables', title: 'Views and Virtual Tables', minutes: 14, body: views },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
