Some foreign keys point back at their own table. Every employee has a `manager_id`, and the manager is another row of `employees`. To show an employee's name next to their manager's name, you need two rows of the *same* table side by side in one result row. A **self-join** does exactly that: it joins a table to itself.

There's nothing new in the syntax. The trick is to imagine the table printed twice, on two sheets of paper, each playing a different **role**. You give each copy its own alias, and from then on the database treats them like two separate tables that happen to hold the same rows.

```sql
SELECT e.name AS employee, m.name AS manager
FROM employees e                         -- copy 1: the employee
JOIN employees m ON m.id = e.manager_id; -- copy 2: their manager
```

Aliases are mandatory here: without them, `employees.name` would be ambiguous because the table appears twice.

## Employees and their managers

Pick aliases that describe the role (`e` for employee, `m` for manager) and the condition almost writes itself: "the manager's id is the employee's `manager_id`".

```sql run
SELECT e.name AS employee, e.title, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id
ORDER BY e.id;
```

All 15 employees appear. Helena Cruz is the CEO and has no manager, so her `manager` is NULL. Change `LEFT JOIN` to `JOIN` and she disappears, because her NULL `manager_id` matches nothing. Self-joins follow the same INNER-versus-LEFT rules as any other join: decide whether rows without a partner belong in the answer.

### Direction matters

The same two copies can be connected the other way round. Swap which side of the condition each alias sits on and you get the opposite relationship: not "who is my manager?" but "who reports to me?"

```sql run
SELECT boss.name AS manager, e.name AS direct_report
FROM employees boss
JOIN employees e ON e.manager_id = boss.id
WHERE boss.id = 2
ORDER BY e.name;
```

Martin Osei manages two store managers. A useful check whenever you write a self-join: read the ON condition aloud with the role names. "The report's `manager_id` is the boss's `id`" makes sense; "the boss's `manager_id` is the report's `id`" describes a different question entirely.

## Climbing more than one level

Each extra level up the hierarchy is another copy of the table, with its own alias. To show an employee's manager *and* the manager's manager, you need three copies: the employee, the manager, and the manager's manager.

The important detail is what the third copy connects to. "My manager's manager" is the row whose `id` is the **manager's** `manager_id`, so its ON condition refers to the second copy, not the first. And every one of those joins has to keep rows without a partner: the CEO has no manager, and the people who report directly to her have no manager's manager.

```exercise
c5-management-chain
```

> [!NOTE]
> This works when you know how many levels you need. For "everyone under Helena Cruz, however deep the tree goes" you'd need a different copy for every level, and you don't know how many there are. That's the job of a **recursive CTE**, which you'll meet in the Subqueries and CTEs chapter.

## Customer referrals

`customers.referred_by` holds the id of the customer who recommended the shop. Once two copies are side by side, you can compare any of their columns. Here `c` is the referred customer and `r` the referrer. Did anyone recommend the shop to a neighbour in the same city?

```sql run
SELECT c.first_name, c.last_name, c.city,
       r.first_name AS referrer_first, r.last_name AS referrer_last
FROM customers c
JOIN customers r ON r.id = c.referred_by
WHERE r.city = c.city;
```

Only one of the ten referrals stayed inside one city. Remove the WHERE line to see all ten. An INNER JOIN is right here: customers who weren't referred have a NULL `referred_by` and drop out, which is what this question wants.

Comparing a row with its related row is also a powerful way to check data quality. The referrer should have been a customer *before* the person they referred. Is that always true?

```exercise
c5-referral-date-check
```

## Pairs of rows: same price, different book

A self-join doesn't have to follow a foreign key. Joining on an ordinary column finds **pairs** of rows that share a value. Which books cost exactly the same? Here's a first attempt, kept small by only looking at prices of 49 and above:

```sql run
SELECT a.title, b.title, a.price
FROM books a
JOIN books b ON b.price = a.price
WHERE a.price >= 49
ORDER BY a.price, a.title, b.title;
```

That's 13 rows for what are really only four pairs. Two problems:

1. **Self-pairs.** Every book has the same price as itself, so *Clean Functions* is paired with *Clean Functions*.
2. **Mirror pairs.** (*Indexes Explained*, *Designing Data Models*) and (*Designing Data Models*, *Indexes Explained*) are the same pair listed twice.

Adding `a.id <> b.id` fixes the first problem but not the second: still 8 rows. The standard fix for both is to require an **order** between the two ids:

```sql run
SELECT a.id, a.title, b.id, b.title, a.price
FROM books a
JOIN books b ON b.price = a.price AND a.id < b.id
WHERE a.price >= 49
ORDER BY a.price, a.id, b.id;
```

Four rows. `a.id < b.id` can't be true when both sides are the same book, and of the two orderings of a pair only one has the smaller id first. Use `<` (or `>`) whenever you want each unordered pair exactly once. Try removing the `WHERE` line: the full list of same-price pairs is long, because ten books share the price 14.99.

> [!WARNING]
> Self-joins on a non-unique column grow fast. Ten books at 14.99 produce 100 combinations with no condition, 90 with `<>`, and 45 with `<`. On a table with thousands of rows sharing a value, an accidental self-join can produce millions of rows. Always restrict the pairs (`a.id < b.id`) and filter as early as you can.

## Comparing rows within one table

The same pattern answers many "find related rows" questions. Which customers share both a last name and a city, perhaps members of one household who could get a single catalogue?

```sql run
SELECT a.first_name, b.first_name, a.last_name, a.city
FROM customers a
JOIN customers b
  ON  b.last_name = a.last_name
  AND b.city = a.city
  AND a.id < b.id
ORDER BY a.city, a.last_name;
```

Each condition in the ON clause narrows what counts as a pair: same last name, same city, and listed once. You could compare dates (who joined within a week of each other), numbers (employees with the same salary) or any mix. Change the conditions to `b.department = a.department AND a.id < b.id` on `employees` and you have every pair of colleagues.

> [!TIP]
> A self-join that compares two *different* rows usually needs three things in its ON clause: the shared value (`b.price = a.price`), a rule against self-pairs, and a rule against mirror pairs. `a.id < b.id` covers the last two at once.

> [!KEY]
> - A **self-join** joins a table to itself; give each copy an alias named after its role (`e` and `m`, `c` and `r`).
> - The direction of the ON condition decides the question: `m.id = e.manager_id` finds my manager, `e.manager_id = boss.id` finds my reports.
> - Use LEFT JOIN when rows without a partner (the CEO, unreferred customers) must stay in the result.
> - Each extra level of a hierarchy needs another copy of the table, joined to the previous copy.
> - To list **pairs** of rows once each, add `a.id < b.id`, which removes both self-pairs and mirror pairs.
