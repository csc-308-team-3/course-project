import { useState } from 'react';
import styles from './HouseholdHeader.module.css';

export default function HouseholdHeader({ name, inviteCode, children }) {
  const [copyMessage, setCopyMessage] = useState('');

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopyMessage('Copied!');
    } catch {
      setCopyMessage('Copy failed');
    }

    window.setTimeout(() => setCopyMessage(''), 2000);
  }

  return (
    <section className="board-intro">
      <p className="eyebrow">HOUSEHOLD CHORE BOARD</p>
      <h1 className="board-title">{name}</h1>

      <div className={styles.boardDetails}>
        {children}

        <p className={styles.groupCode}>
          Group code: <strong>{inviteCode}</strong>
          <button
            type="button"
            className={styles.copyCodeButton}
            onClick={handleCopyCode}
            title={copyMessage || 'Copy group code'}
            aria-label={copyMessage || 'Copy group code'}
          >
            {copyMessage === 'Copied!' ? '✓' : '⧉'}
          </button>
        </p>
      </div>
    </section>
  );
}
