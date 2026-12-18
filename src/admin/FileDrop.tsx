import { useRef, useState, type ReactNode } from 'react';
import { UploadCloud } from 'lucide-react';
import { RULES, validateFile, type FileKind } from './upload';

export interface AcceptedFile {
  file: File;
  contentType: string;
}

/** Drag-and-drop (or click / keyboard) file picker with validation. */
export function FileDrop({
  kind,
  label,
  multiple = false,
  compact = false,
  onAccept,
  onError,
  children,
  disabled,
  id,
}: {
  kind: FileKind;
  label: string;
  multiple?: boolean;
  compact?: boolean;
  onAccept: (files: AcceptedFile[]) => void;
  onError: (msg: string) => void;
  children?: ReactNode;
  disabled?: boolean;
  id: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [checking, setChecking] = useState(false);
  const rule = RULES[kind];

  const handle = async (list: FileList | null) => {
    if (!list?.length) return;
    const files = Array.from(list).slice(0, multiple ? 20 : 1);
    setChecking(true);
    const ok: AcceptedFile[] = [];
    for (const f of files) {
      try {
        ok.push({ file: f, contentType: await validateFile(f, kind) });
      } catch (e) {
        onError((e as Error).message);
      }
    }
    setChecking(false);
    if (ok.length) onAccept(ok);
    if (input.current) input.current.value = '';
  };

  return (
    <div className={`drop ${compact ? 'drop--compact' : ''}`}>
      <div
        className={`drop__zone ${over ? 'is-over' : ''} ${disabled ? 'is-disabled' : ''}`}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
        aria-disabled={disabled}
        onClick={() => !disabled && input.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            input.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) handle(e.dataTransfer.files);
        }}
      >
        <UploadCloud size={compact ? 18 : 22} aria-hidden="true" />
        <span className="drop__label" id={`${id}-label`}>
          {checking ? 'Checking…' : label}
        </span>
        <span className="drop__hint" id={`${id}-hint`}>
          Drag &amp; drop or click · {rule.label}
        </span>
        <input ref={input} type="file" hidden accept={rule.accept} multiple={multiple} onChange={(e) => handle(e.target.files)} />
      </div>
      {children}
    </div>
  );
}

export function Progress({ value }: { value?: number }) {
  if (value === undefined) return null;
  const pct = Math.round(value * 100);
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Upload progress">
      <span style={{ transform: `scaleX(${value})` }} />
      <em>{pct}%</em>
    </div>
  );
}
