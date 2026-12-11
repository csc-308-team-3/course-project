import styles from './InitialsAvatar.module.css';

export default function InitialsAvatar({
  name = '',
  size = 'small',
  className = '',
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  return (
    <span className={`${styles.avatar} ${styles[size]} ${className}`.trim()}>
      {initials}
    </span>
  );
}
