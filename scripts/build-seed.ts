/**
 * Generates src/data/bookstore.sql — the main practice database.
 * Deterministic: same output every run (seeded PRNG). All people, books and
 * companies are fictional. Run with: pnpm seed
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20240917);
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)];
function weighted<T>(xs: readonly T[], weight: (x: T, i: number) => number): T {
  const ws = xs.map(weight);
  let r = rand() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < xs.length; i++) {
    r -= ws[i];
    if (r <= 0) return xs[i];
  }
  return xs[xs.length - 1];
}
const pad = (n: number) => String(n).padStart(2, '0');
const isoDate = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDate(d);
};

type V = string | number | null;
function lit(v: V): string {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${v.replace(/'/g, "''")}'`;
}
function insert(table: string, cols: string[], rows: V[][]): string {
  return `INSERT INTO ${table} (${cols.join(', ')}) VALUES\n${rows.map((r) => `  (${r.map(lit).join(', ')})`).join(',\n')};\n`;
}

// ---------------------------------------------------------------- publishers
const publishers: V[][] = [
  [1, 'Lantern House', 'USA', 1952],
  [2, 'Northwind Press', 'UK', 1898],
  [3, 'Byte & Quill', 'USA', 2004],
  [4, 'Maple Leaf Books', 'Canada', 1971],
  [5, 'Saffron Pages', 'India', 1989],
  [6, 'Edelweiss Verlag', 'Germany', 1923],
  [7, 'Southern Cross Publishing', 'Australia', 1966],
  [8, 'Paperkite', 'UK', 2015],
];

// ---------------------------------------------------------------- categories (3-level tree)
const categories: V[][] = [
  [1, 'Fiction', null],
  [2, 'Non-Fiction', null],
  [3, 'Technology', null],
  [4, 'Children', null],
  [5, 'Mystery', 1],
  [6, 'Science Fiction', 1],
  [7, 'Fantasy', 1],
  [8, 'Romance', 1],
  [9, 'History', 2],
  [10, 'Biography', 2],
  [11, 'Science', 2],
  [12, 'Programming', 3],
  [13, 'Databases', 3],
  [14, 'Data Science', 3],
  [15, 'Web Development', 12],
  [16, 'Poetry', 1], // intentionally has no books
];

// ---------------------------------------------------------------- authors
const authors: V[][] = [
  [1, 'Mara Okonkwo', 'Nigeria', 1974],
  [2, 'Elias Varga', 'Hungary', 1981],
  [3, 'Priya Raman', 'India', 1985],
  [4, 'Tobias Lindqvist', 'Sweden', 1969],
  [5, 'Hana Sato', 'Japan', 1990],
  [6, 'Declan Murphy', 'Ireland', 1958],
  [7, 'Lucia Ferreira', 'Brazil', 1977],
  [8, 'Noah Whitfield', 'USA', 1983],
  [9, 'Amara Diallo', 'Senegal', 1992],
  [10, 'Felix Brandt', 'Germany', 1971],
  [11, 'Sofia Marchetti', 'Italy', 1966],
  [12, 'Kenji Watanabe', 'Japan', 1979],
  [13, 'Grace Holloway', 'UK', 1962],
  [14, 'Omar Haddad', 'Jordan', 1988],
  [15, 'Isla McKenzie', 'Australia', 1994],
  [16, 'Viktor Petrov', 'Bulgaria', 1975],
  [17, 'Chloe Tremblay', 'Canada', 1986],
  [18, 'Arjun Mehta', 'India', 1980],
  [19, 'Freya Nilsen', 'Norway', 1991],
  [20, 'Samuel Adeyemi', 'Nigeria', 1973],
  [21, 'Nadia Kowalski', 'Poland', 1984],
  [22, 'Rafael Ortega', 'Mexico', 1968],
  [23, 'Ingrid Bauer', 'Austria', 1959],
  [24, 'Leo Fontaine', 'France', 1997], // no books yet
  [25, 'Ruth Abernathy', null, null], // no books, unknown details
];

// ---------------------------------------------------------------- books
// [title, author_id, category_id, publisher_id | null]
const bookSpecs: [string, number, number, number | null][] = [
  // Mystery (5)
  ['The Lighthouse Ledger', 13, 5, 2],
  ['Seven Keys to Ashford', 13, 5, 2],
  ['A Quiet Poison', 6, 5, 1],
  ['The Harbour Detective', 6, 5, 4],
  ['Midnight at Wren Hall', 13, 5, 8],
  ["The Clockmaker's Alibi", 21, 5, null],
  // Science Fiction (6)
  ['Orbit of Glass', 2, 6, 1],
  ['The Last Signal', 2, 6, 1],
  ['Rust Planet', 16, 6, 6],
  ['Children of the Static', 9, 6, 8],
  ['Neon Tide', 5, 6, 3],
  ['Quantum Orchard', 2, 6, 7],
  // Fantasy (6)
  ['The Ember Crown', 19, 7, 2],
  ['Song of the Salt Witch', 19, 7, 2],
  ['A Map of Lost Rivers', 7, 7, 4],
  ['The Tin Dragon', 5, 7, 8],
  ['Kingdom of Moths', 16, 7, null],
  ['Ashes Remember', 9, 7, 1],
  // Romance (4)
  ['Letters from Lisbon', 7, 8, 1],
  ['Summer at Kestrel Bay', 15, 8, 7],
  ['The Bakery on Fifth', 17, 8, 4],
  ['Second Spring', 11, 8, 6],
  // History (5)
  ['Rivers of Empire', 20, 9, 2],
  ['The Silk Ledger', 14, 9, 5],
  ['Iron and Steam', 10, 9, 6],
  ['Cities Beneath Cities', 22, 9, 1],
  ['The Long Winter of 1709', 4, 9, 2],
  // Biography (4)
  ['A Life in Numbers', 23, 10, 6],
  ['The Cartographer', 11, 10, 2],
  ['Barefoot Engineer', 20, 10, 5],
  ['Voice of the Valley', 22, 10, null],
  // Science (5)
  ['The Patient Universe', 4, 11, 2],
  ['Small Wonders: Microbes', 1, 11, 1],
  ['Why Bridges Stand', 10, 11, 6],
  ['The Brain at Play', 15, 11, 7],
  ['Oceans in Motion', 1, 11, 8],
  // Programming (6)
  ['Practical Python Patterns', 8, 12, 3],
  ['Clean Functions', 8, 12, 3],
  ['Rust for the Curious', 12, 12, 3],
  ['Concurrency Without Tears', 12, 12, 1],
  ['The Pragmatic Debugger', 18, 12, 5],
  ['Algorithms by Hand', 3, 12, 5],
  // Web Development (4)
  ['Modern CSS Layouts', 17, 15, 4],
  ['Shipping Web Apps', 8, 15, 3],
  ['HTTP Deep Dive', 14, 15, 3],
  ['Accessible by Default', 21, 15, 8],
  // Databases (5)
  ['SQL from the Ground Up', 3, 13, 3],
  ['Indexes Explained', 3, 13, 3],
  ['Designing Data Models', 18, 13, 5],
  ['The Transaction Log', 12, 13, 1],
  ['Query Tuning Field Guide', 18, 13, 3],
  // Data Science (5)
  ['Statistics for Skeptics', 1, 14, 2],
  ['Data Cleaning Cookbook', 3, 14, 5],
  ['Visual Stories with Data', 14, 14, 3],
  ['Machine Learning Basics', 18, 14, 3],
  ['Time Series in Practice', 10, 14, 6],
  // Children (4)
  ['Pip the Brave Pigeon', 15, 4, 7],
  ['The Moon Who Lost Her Shoes', 9, 4, 8],
  ['Counting Clouds', 17, 4, 4],
  ['Robot Learns to Dance', 5, 4, 1],
];

const fictionPrices = [9.99, 12.99, 14.99, 14.99, 16.99, 18.99, 19.99];
const nonFictionPrices = [16.99, 19.99, 22.5, 24.99, 24.99, 27.99];
const techPrices = [29.99, 34.99, 39.99, 39.99, 44.99, 49.99, 54.99];
const kidsPrices = [7.99, 8.99, 9.99, 9.99];
const priceFor = (cat: number) =>
  [12, 13, 14, 15].includes(cat)
    ? pick(techPrices)
    : [9, 10, 11].includes(cat)
      ? pick(nonFictionPrices)
      : cat === 4
        ? pick(kidsPrices)
        : pick(fictionPrices);

const books: V[][] = bookSpecs.map(([title, author, cat, pub], i) => {
  const id = i + 1;
  const year = cat === 4 ? int(2010, 2024) : [12, 13, 14, 15].includes(cat) ? int(2012, 2025) : int(1995, 2024);
  const date = `${year}-${pad(int(1, 12))}-${pad(int(1, 28))}`;
  const pages = cat === 4 ? int(24, 48) : [12, 13, 14, 15].includes(cat) ? int(220, 640) : int(180, 520);
  let stock = int(0, 60);
  if (id % 11 === 0) stock = 0; // a few out of stock
  if (id % 7 === 3) stock = int(1, 4); // a few running low
  return [id, title, author, pub, cat, priceFor(cat), stock, id % 13 === 5 ? null : pages, date];
});

// ---------------------------------------------------------------- employees (4-level hierarchy)
const employees: V[][] = [
  [1, 'Helena Cruz', 'CEO', 'Management', null, 185000, '2015-03-02'],
  [2, 'Martin Osei', 'Head of Retail', 'Sales', 1, 120000, '2016-06-13'],
  [3, 'Yuki Tanaka', 'Head of Online', 'Online', 1, 125000, '2017-01-09'],
  [4, 'Ben Carter', 'Operations Manager', 'Warehouse', 1, 98000, '2016-11-21'],
  [5, 'Aisha Rahman', 'Store Manager', 'Sales', 2, 76000, '2018-04-16'],
  [6, 'Pavel Novak', 'Store Manager', 'Sales', 2, 74000, '2019-02-04'],
  [7, 'Lina Haddad', 'E-commerce Lead', 'Online', 3, 88000, '2019-08-19'],
  [8, 'Jonas Weber', 'Warehouse Supervisor', 'Warehouse', 4, 61000, '2018-10-01'],
  [9, 'Carmen Diaz', 'Sales Associate', 'Sales', 5, 42000, '2020-05-11'],
  [10, 'Ethan Brooks', 'Sales Associate', 'Sales', 5, 43500, '2021-03-22'],
  [11, 'Mei Lin', 'Sales Associate', 'Sales', 6, 41000, '2022-01-10'],
  [12, 'Ravi Kumar', 'Sales Associate', 'Sales', 6, 44000, '2020-09-28'],
  [13, 'Olivia Grant', 'Support Specialist', 'Online', 7, 52000, '2021-07-05'],
  [14, 'Tomás Silva', 'Picker', 'Warehouse', 8, 36000, '2023-02-13'],
  [15, 'Zara Ali', 'Picker', 'Warehouse', 8, 36000, '2023-06-26'],
];
const salesStaff = [9, 10, 11, 12, 5, 6];

// ---------------------------------------------------------------- customers
const firstNames = ['Ava', 'Liam', 'Maya', 'Noah', 'Zoe', 'Ethan', 'Isha', 'Lucas', 'Emma', 'Omar', 'Chloe', 'Mateo', 'Sara', 'Leo', 'Nina', 'Kai', 'Ella', 'Ravi', 'Mila', 'Jonah', 'Aria', 'Felix', 'Hana', 'Sam', 'Lea'];
const lastNames = ['Patel', 'Nguyen', 'Kim', 'Garcia', 'Smith', 'Rossi', 'Muller', 'Okafor', 'Haddad', 'Silva', 'Brown', 'Ivanova', 'Tanaka', 'Novak', 'Walsh', 'Kowalski', 'Dubois', 'Jensen', 'Costa', 'Reyes'];
const places: [string, string][] = [
  ['New York', 'USA'], ['Austin', 'USA'], ['Seattle', 'USA'], ['Chicago', 'USA'],
  ['London', 'UK'], ['Manchester', 'UK'], ['Edinburgh', 'UK'],
  ['Toronto', 'Canada'], ['Vancouver', 'Canada'],
  ['Mumbai', 'India'], ['Bengaluru', 'India'],
  ['Berlin', 'Germany'], ['Munich', 'Germany'],
  ['Sydney', 'Australia'], ['Melbourne', 'Australia'],
  ['Dublin', 'Ireland'],
];
const NUM_CUSTOMERS = 50;
const usedNames = new Set<string>();
const customers: V[][] = [];
for (let id = 1; id <= NUM_CUSTOMERS; id++) {
  let first: string, last: string;
  do {
    first = pick(firstNames);
    last = pick(lastNames);
  } while (usedNames.has(first + last));
  usedNames.add(first + last);
  const [city, country] = weighted(places, (_p, i) => (i < 5 ? 3 : 1.5));
  const joined = addDays('2022-01-01', int(0, 1000));
  const email = id % 9 === 4 ? null : `${first}.${last}@example.com`.toLowerCase();
  const phone = id % 4 === 1 ? null : `+1-555-${String(int(100, 999))}-${String(int(1000, 9999))}`;
  // referral chains: customers 11..30 may be referred by an earlier customer
  let referred: number | null = null;
  if (id > 10 && id <= 30 && id % 2 === 0) referred = int(1, id - 1);
  customers.push([id, first, last, email, phone, id % 17 === 8 ? null : city, country, joined, referred]);
}
// customers 43..50 never order (inactive)
const activeCustomers = customers.map((c) => c[0] as number).filter((id) => id <= 42);

// ---------------------------------------------------------------- orders + items
const neverOrdered = new Set([6, 22, 31, 46, 57, 60]);
const orderableBooks = books.map((b) => b[0] as number).filter((id) => !neverOrdered.has(id));
const bestsellers = new Set([1, 7, 13, 37, 47, 52, 23, 41]);
const statuses = ['delivered', 'shipped', 'pending', 'cancelled'] as const;

const orders: V[][] = [];
const items: V[][] = [];
let itemId = 1;
const NUM_ORDERS = 220;
const datesSorted: string[] = [];
for (let i = 0; i < NUM_ORDERS; i++) {
  let d: string;
  // heavier in Nov/Dec
  do {
    d = addDays('2023-01-01', int(0, 730));
  } while (!['11', '12'].includes(d.slice(5, 7)) && rand() < 0.25);
  datesSorted.push(d);
}
datesSorted.sort();
for (let i = 0; i < NUM_ORDERS; i++) {
  const id = i + 1;
  const date = datesSorted[i];
  const cust = weighted(activeCustomers, (c) => (c % 5 === 0 ? 4 : c % 3 === 0 ? 2 : 1));
  const isRecent = date >= '2024-12-10';
  const status = isRecent
    ? pick(['pending', 'shipped', 'pending'] as const)
    : weighted(statuses, (s) => ({ delivered: 78, shipped: 4, pending: 2, cancelled: 12 })[s]);
  const employee = rand() < 0.4 ? null : pick(salesStaff); // null = online order
  orders.push([id, cust, employee, date, status]);
  const n = weighted([1, 2, 3, 4], (k) => [5, 3, 1.5, 0.7][k - 1]);
  const chosen = new Set<number>();
  while (chosen.size < n) chosen.add(weighted(orderableBooks, (b) => (bestsellers.has(b) ? 5 : 1)));
  for (const bookId of chosen) {
    const price = books[bookId - 1][5] as number;
    const discounted = rand() < 0.15 ? Math.round(price * 0.9 * 100) / 100 : price;
    const qty = weighted([1, 2, 3, 5], (q) => ({ 1: 80, 2: 14, 3: 5, 5: 1 })[q] ?? 1);
    items.push([itemId++, id, bookId, qty, discounted]);
  }
}

// ---------------------------------------------------------------- reviews (only for books the customer bought)
const bought: [number, number, string][] = [];
const seenPairs = new Set<string>();
for (const it of items) {
  const order = orders[(it[1] as number) - 1];
  if (order[4] !== 'delivered') continue;
  const key = `${it[2]}-${order[1]}`;
  if (seenPairs.has(key)) continue;
  seenPairs.add(key);
  bought.push([it[2] as number, order[1] as number, order[3] as string]);
}
const reviews: V[][] = [];
const comments = [
  'Could not put it down.', 'Solid, but the middle drags.', 'Exactly what I needed.', 'Beautifully written.',
  'Too long for what it says.', 'My kids loved it!', 'Great examples throughout.', 'A bit dated now.',
  'Would recommend to a friend.', 'Not for me.', 'Clear and practical.', 'The ending surprised me.',
];
let reviewId = 1;
for (const [bookId, custId, date] of bought) {
  if (rand() > 0.42) continue;
  const base = bestsellers.has(bookId) ? 4.3 : 3.6;
  const rating = Math.max(1, Math.min(5, Math.round(base + (rand() - 0.5) * 3)));
  reviews.push([reviewId++, bookId, custId, rating, rand() < 0.25 ? null : pick(comments), addDays(date, int(5, 60))]);
}

// ---------------------------------------------------------------- write
const schema = `-- Query Lab bookstore database (generated by scripts/build-seed.ts — do not edit by hand)
PRAGMA foreign_keys = OFF;

CREATE TABLE publishers (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL UNIQUE,
  country      TEXT NOT NULL,
  founded_year INTEGER
);

CREATE TABLE authors (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  country    TEXT,
  birth_year INTEGER
);

CREATE TABLE categories (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL UNIQUE,
  parent_id INTEGER REFERENCES categories(id)
);

CREATE TABLE books (
  id             INTEGER PRIMARY KEY,
  title          TEXT NOT NULL,
  author_id      INTEGER NOT NULL REFERENCES authors(id),
  publisher_id   INTEGER REFERENCES publishers(id),
  category_id    INTEGER NOT NULL REFERENCES categories(id),
  price          REAL NOT NULL CHECK (price >= 0),
  stock          INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  pages          INTEGER,
  published_date TEXT
);

CREATE TABLE customers (
  id          INTEGER PRIMARY KEY,
  first_name  TEXT NOT NULL,
  last_name   TEXT NOT NULL,
  email       TEXT UNIQUE,
  phone       TEXT,
  city        TEXT,
  country     TEXT NOT NULL,
  joined_at   TEXT NOT NULL,
  referred_by INTEGER REFERENCES customers(id)
);

CREATE TABLE employees (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  title      TEXT NOT NULL,
  department TEXT NOT NULL,
  manager_id INTEGER REFERENCES employees(id),
  salary     INTEGER NOT NULL,
  hire_date  TEXT NOT NULL
);

CREATE TABLE orders (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  employee_id INTEGER REFERENCES employees(id),
  order_date  TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('pending', 'shipped', 'delivered', 'cancelled'))
);

CREATE TABLE order_items (
  id         INTEGER PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id),
  book_id    INTEGER NOT NULL REFERENCES books(id),
  quantity   INTEGER NOT NULL CHECK (quantity > 0),
  unit_price REAL NOT NULL
);

CREATE TABLE reviews (
  id          INTEGER PRIMARY KEY,
  book_id     INTEGER NOT NULL REFERENCES books(id),
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  created_at  TEXT NOT NULL
);

`;

const sql =
  schema +
  insert('publishers', ['id', 'name', 'country', 'founded_year'], publishers) +
  insert('authors', ['id', 'name', 'country', 'birth_year'], authors) +
  insert('categories', ['id', 'name', 'parent_id'], categories) +
  insert('books', ['id', 'title', 'author_id', 'publisher_id', 'category_id', 'price', 'stock', 'pages', 'published_date'], books) +
  insert('customers', ['id', 'first_name', 'last_name', 'email', 'phone', 'city', 'country', 'joined_at', 'referred_by'], customers) +
  insert('employees', ['id', 'name', 'title', 'department', 'manager_id', 'salary', 'hire_date'], employees) +
  insert('orders', ['id', 'customer_id', 'employee_id', 'order_date', 'status'], orders) +
  insert('order_items', ['id', 'order_id', 'book_id', 'quantity', 'unit_price'], items) +
  insert('reviews', ['id', 'book_id', 'customer_id', 'rating', 'comment', 'created_at'], reviews) +
  '\nPRAGMA foreign_keys = ON;\n';

const out = fileURLToPath(new URL('../src/data/bookstore.sql', import.meta.url));
writeFileSync(out, sql);
console.log(
  `wrote ${out}: ${books.length} books, ${customers.length} customers, ${orders.length} orders, ${items.length} items, ${reviews.length} reviews`,
);
