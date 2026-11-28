import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <div className="font-mono text-sm text-zinc-500">SELECT * FROM pages WHERE url = ?</div>
      <h1 className="mt-3 text-2xl font-bold">0 rows returned</h1>
      <p className="mt-2 text-zinc-500">That page doesn't exist.</p>
      <Link to="/" className="mt-6 inline-block text-accent-700 hover:underline">
        Back to the course
      </Link>
    </div>
  );
}
