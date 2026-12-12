import styles from './HouseholdHeading.module.css';

export default function HouseholdHeading({
  name,
  eyebrow,
  children,
  className,
}) {
  return (
    <section
      className={className ? `${styles.heading} ${className}` : styles.heading}
    >
      <p className="eyebrow">{eyebrow}</p>
      <h1 className={styles.title}>{name}</h1>
      {children}
    </section>
  );
}
