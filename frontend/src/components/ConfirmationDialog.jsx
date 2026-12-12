import { useId } from 'react';
import styles from './ConfirmationDialog.module.css';

export default function ConfirmationDialog({
  title,
  children,
  error,
  cancelLabel,
  confirmLabel,
  pendingLabel,
  pending,
  destructive,
  compact,
  onCancel,
  onConfirm,
}) {
  const titleId = useId();

  return (
    <div className={styles.backdrop}>
      <section
        className={compact ? `${styles.panel} ${styles.compact}` : styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId}>{title}</h2>
        <p>{children}</p>
        {error}

        <div
          className={
            compact
              ? styles.actions
              : `${styles.actions} ${styles.stackActions}`
          }
        >
          <button
            type="button"
            className="secondary-button"
            onClick={onCancel}
            disabled={pending}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={
              destructive
                ? `small-primary-button ${styles.destructive}`
                : 'small-primary-button'
            }
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
