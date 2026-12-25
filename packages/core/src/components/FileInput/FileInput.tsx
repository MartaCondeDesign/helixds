import * as React from 'react';
import { cn } from '../../lib/utils';
import { Button } from '../Button';
import type { FileInputProps } from './FileInput.types';

let idCounter = 0;

/** What the field shows: the file's name, "N files", or the placeholder. */
function summary(files: FileList | null, placeholder: string): { text: string; empty: boolean } {
  if (!files || files.length === 0) return { text: placeholder, empty: true };
  if (files.length === 1) return { text: files[0]?.name ?? placeholder, empty: false };
  return { text: `${files.length} files`, empty: false };
}

// The native <input type="file"> is stretched invisibly over the whole field (contract rationale): it gets
// the clicks, the keyboard focus and the dropped files, natively. The Button under it is only drawn.
const FileInput = React.forwardRef<HTMLInputElement, FileInputProps>(
  (
    {
      label,
      hideLabel   = false,
      invalid     = false,
      fullWidth   = false,
      buttonLabel = 'Choose file',
      placeholder = 'No file chosen',
      description,
      errorMessage,
      id,
      disabled,
      required,
      className,
      onChange,
      onDragEnter,
      onDragLeave,
      onDrop,
      ...props
    },
    ref,
  ) => {
    const [uid] = React.useState(() => id ?? `helix-file-input-${++idCounter}`);
    const descId  = description && !invalid ? `${uid}-desc`  : undefined;
    const errorId = invalid && errorMessage ? `${uid}-error` : undefined;
    const describedBy = [descId, errorId].filter(Boolean).join(' ') || undefined;

    const [files, setFiles] = React.useState<FileList | null>(null);
    const [dragging, setDragging] = React.useState(false);
    const shown = summary(files, placeholder);

    return (
      <div
        data-helix-part="file-input-root"
        data-full-width={fullWidth ? 'true' : undefined}
        data-disabled={disabled ? 'true' : undefined}
        className={cn(className)}
      >
        <label
          data-helix-part="file-input-label"
          htmlFor={uid}
          style={hideLabel ? { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap' } : undefined}
        >
          {label}
          {required && <span data-helix-part="file-input-required" aria-hidden="true"> *</span>}
        </label>

        <div
          data-helix-part="file-input-wrapper"
          data-invalid={invalid ? 'true' : undefined}
          data-disabled={disabled ? 'true' : undefined}
          data-dragging={dragging && !disabled ? 'true' : undefined}
        >
          <span data-helix-part="file-input-button" aria-hidden="true">
            <Button variant="secondary" size="s" type="button" tabIndex={-1} disabled={disabled}>
              {buttonLabel}
            </Button>
          </span>

          <span
            data-helix-part="file-input-value"
            data-empty={shown.empty ? 'true' : undefined}
            aria-hidden="true"
          >
            {shown.text}
          </span>

          <input
            ref={ref}
            id={uid}
            type="file"
            data-helix-part="file-input-field"
            disabled={disabled}
            required={required}
            aria-invalid={invalid ? 'true' : undefined}
            aria-required={required ? 'true' : undefined}
            aria-describedby={describedBy}
            {...props}
            onChange={e => {
              setFiles(e.currentTarget.files);
              onChange?.(e);
            }}
            onDragEnter={e => { setDragging(true); onDragEnter?.(e); }}
            onDragLeave={e => { setDragging(false); onDragLeave?.(e); }}
            onDrop={e => { setDragging(false); onDrop?.(e); }}
          />
        </div>

        {description && !invalid && (
          <p id={descId} data-helix-part="file-input-description">
            {description}
          </p>
        )}

        {invalid && errorMessage && (
          <p id={errorId} data-helix-part="file-input-error">
            {errorMessage}
          </p>
        )}
      </div>
    );
  },
);

FileInput.displayName = 'FileInput';

export { FileInput };
