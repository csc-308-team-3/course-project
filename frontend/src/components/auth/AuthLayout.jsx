import PageDecorations from '../PageDecorations';
import '../../styles/auth.css';
import styles from './AuthLayout.module.css';

export default function AuthLayout({ eyebrow, subtitle, children }) {
  return (
    <main className="app-page">
      <PageDecorations />

      <section className={`app-card ${styles.card}`}>
        <div className="brand-mark">⌂</div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">ChoreMate</h1>
        <p className="page-subtitle">{subtitle}</p>
        {children}
      </section>
    </main>
  );
}
