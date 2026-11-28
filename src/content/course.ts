import ch01 from './chapters/01-introduction';
import ch02 from './chapters/02-sql-basics';
import ch03 from './chapters/03-manipulating-data';
import ch04 from './chapters/04-defining-tables';
import ch05 from './chapters/05-multi-table-queries';
import ch06 from './chapters/06-aggregate-functions';
import ch07 from './chapters/07-scalar-functions';
import ch08 from './chapters/08-subqueries-and-ctes';
import ch09 from './chapters/09-window-functions';
import ch10 from './chapters/10-performance-and-integrity';
import type { Chapter } from './types';

/** Course order. Each chapter lives in its own folder under ./chapters. */
export const COURSE: Chapter[] = [ch01, ch02, ch03, ch04, ch05, ch06, ch07, ch08, ch09, ch10];
