import bookstoreSql from './bookstore.sql?raw';

export interface Dataset {
  id: string;
  name: string;
  description: string;
  sql: string;
}

export const DATASETS: Dataset[] = [
  {
    id: 'bookstore',
    name: 'Bookstore',
    description:
      'An online + retail bookstore: books, authors, publishers, categories, customers, orders, order items, employees and reviews.',
    sql: bookstoreSql,
  },
  {
    id: 'empty',
    name: 'Empty database',
    description: 'No tables at all — a blank canvas for CREATE TABLE practice.',
    sql: '',
  },
];

export function datasetSql(id: string): string {
  const d = DATASETS.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown dataset: ${id}`);
  return d.sql;
}
