import { Widget } from '../components/widgets/registry';
import { WIDGET_NAMES } from '../components/widgets/names';

/** Unlinked page showing every widget — used for visual checks and e2e smoke tests. */
export default function WidgetGallery() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">Widget gallery</h1>
      {WIDGET_NAMES.map((n) => (
        <section key={n} id={n} data-widget={n}>
          <Widget name={n} props={{}} />
        </section>
      ))}
    </div>
  );
}
