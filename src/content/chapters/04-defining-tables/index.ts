import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import creatingTables from './lessons/01-creating-tables.md?raw';
import dataTypesInSqlite from './lessons/02-data-types-in-sqlite.md?raw';
import commonDataTypes from './lessons/03-common-data-types.md?raw';
import moreOnNumericTypes from './lessons/04-more-on-numeric-types.md?raw';
import temporalDataTypes from './lessons/05-temporal-data-types.md?raw';
import checkConstraints from './lessons/06-check-constraints.md?raw';
import primaryKeyConstraint from './lessons/07-primary-key-constraint.md?raw';
import modifyingTables from './lessons/08-modifying-tables.md?raw';
import droppingAndTruncating from './lessons/09-dropping-and-truncating.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'defining-tables',
  number: 4,
  title: 'Defining Tables',
  summary: 'Design tables with the right types and constraints, and evolve them over time.',
  lessons: [
    { slug: 'creating-tables', title: 'Creating Tables', minutes: 12, body: creatingTables },
    { slug: 'data-types-in-sqlite', title: 'Data Types in SQLite', minutes: 12, body: dataTypesInSqlite },
    { slug: 'common-data-types', title: 'Common Data Types', minutes: 12, body: commonDataTypes },
    { slug: 'more-on-numeric-types', title: 'More on Numeric Types', minutes: 12, body: moreOnNumericTypes },
    { slug: 'temporal-data-types', title: 'Temporal Data Types', minutes: 13, body: temporalDataTypes },
    { slug: 'check-constraints', title: 'CHECK Constraints', minutes: 12, body: checkConstraints },
    { slug: 'primary-key-constraint', title: 'Primary Key Constraint', minutes: 13, body: primaryKeyConstraint },
    { slug: 'modifying-tables', title: 'Modifying Tables', minutes: 13, body: modifyingTables },
    { slug: 'dropping-and-truncating', title: 'Dropping and Truncating', minutes: 11, body: droppingAndTruncating },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
