import styles from './StatsSection.module.css';

const STATS = [
  { value: '300', label: 'Productos en Lite Pago' },
  { value: '600', label: 'Productos en Lite Plus' },
  { value: 'Gratis', label: 'Subdominio incluido' },
  { value: 'Culqi', label: 'Pagos integrados' },
] as const;

export default function StatsSection() {
  return (
    <section className={styles.section}>
      <div className={styles.wrap}>
        <div className={styles.sectionHead}>
          <h2>
            <span className="material-symbols-rounded" aria-hidden="true">
              trending_up
            </span>
            Todo lo que incluye
          </h2>
          <p>Herramientas claras y límites definidos desde el primer día.</p>
        </div>

        <div className={styles.statsGrid}>
          {STATS.map((stat) => (
            <div className={styles.statCard} key={stat.label}>
              <div className={styles.statNumber}>{stat.value}</div>
              <div className={styles.statLabel}>{stat.label}</div>
            </div>
          ))}
        </div>

        <div className={styles.statsNote}>
          <span className="material-symbols-rounded">trending_up</span>
          <span>Una plataforma pensada para crecer contigo</span>
        </div>
      </div>
    </section>
  );
}
