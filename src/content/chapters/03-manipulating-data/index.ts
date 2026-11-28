import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import insertOperations from './lessons/01-insert-operations.md?raw';
import updateOperations from './lessons/02-update-operations.md?raw';
import deleteOperations from './lessons/03-delete-operations.md?raw';
import { quiz } from './quiz';

const chapter: Chapter = {
  slug: 'manipulating-data',
  number: 3,
  title: 'Manipulating Data',
  summary: 'Learn how to add, change and remove data safely.',
  lessons: [
    { slug: 'insert-operations', title: 'INSERT Operations', minutes: 14, body: insertOperations },
    { slug: 'update-operations', title: 'UPDATE Operations', minutes: 12, body: updateOperations },
    { slug: 'delete-operations', title: 'DELETE Operations', minutes: 12, body: deleteOperations },
  ],
  exercises,
  challenges,
  quiz,
};

export default chapter;
