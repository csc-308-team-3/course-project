import styles from './PageDecorations.module.css';

export default function PageDecorations() {
  return (
    <>
      <div
        className={`${styles.bubble} ${styles.bubbleOne}`}
        aria-hidden="true"
      />
      <div
        className={`${styles.bubble} ${styles.bubbleTwo}`}
        aria-hidden="true"
      />
      <div
        className={`${styles.sparkle} ${styles.sparkleOne}`}
        aria-hidden="true"
      >
        ✦
      </div>
      <div
        className={`${styles.sparkle} ${styles.sparkleTwo}`}
        aria-hidden="true"
      >
        ✦
      </div>
    </>
  );
}
