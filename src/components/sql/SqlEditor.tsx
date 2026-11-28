import { SQLite, sql } from '@codemirror/lang-sql';
import { Prec } from '@codemirror/state';
import { EditorView, keymap, placeholder as placeholderExt } from '@codemirror/view';
import CodeMirror from '@uiw/react-codemirror';
import { useMemo, useRef } from 'react';
import type { SchemaInfo } from '../../engine/types';
import { useTheme } from '../layout/useTheme';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onRun?: () => void;
  onSubmit?: () => void;
  schema?: SchemaInfo;
  minHeight?: string;
  maxHeight?: string;
  placeholder?: string;
  ariaLabel?: string;
}

export function SqlEditor({ value, onChange, onRun, onSubmit, schema, minHeight = '96px', maxHeight = '420px', placeholder, ariaLabel = 'SQL editor' }: Props) {
  const { dark } = useTheme();
  const runRef = useRef(onRun);
  const submitRef = useRef(onSubmit);
  runRef.current = onRun;
  submitRef.current = onSubmit;

  const completionSchema = useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const t of schema?.tables ?? []) out[t.name] = t.columns.map((c) => c.name);
    return out;
  }, [schema]);

  const extensions = useMemo(
    () => [
      sql({ dialect: SQLite, schema: completionSchema, upperCaseKeywords: true }),
      Prec.highest(
        keymap.of([
          { key: 'Mod-Enter', run: () => (runRef.current?.(), true) },
          { key: 'Shift-Mod-Enter', run: () => (submitRef.current?.(), true) },
        ]),
      ),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
      ...(placeholder ? [placeholderExt(placeholder)] : []),
    ],
    [completionSchema, placeholder, ariaLabel],
  );

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      extensions={extensions}
      theme={dark ? 'dark' : 'light'}
      minHeight={minHeight}
      maxHeight={maxHeight}
      basicSetup={{ foldGutter: false, highlightActiveLineGutter: false, autocompletion: true, searchKeymap: false }}
      className="overflow-hidden"
    />
  );
}
