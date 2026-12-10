'use client';

import { useStorage } from '../context/StorageContext';
import { QUICK_VIEWS, filterByQuickView } from '../utils/quickViews';

export function ViewChips() {
  const { allBaseProducts, quickView, setQuickView } = useStorage();

  return (
    <div className="view-chips" role="group" aria-label="Vistas rápidas">
      {QUICK_VIEWS.map((view) => (
        <button
          type="button"
          key={view.id}
          className={`view-chip ${quickView === view.id ? 'on' : ''}`}
          aria-pressed={quickView === view.id}
          onClick={() => setQuickView(view.id)}
        >
          {view.label} <b>{filterByQuickView(allBaseProducts, view.id).length}</b>
        </button>
      ))}
    </div>
  );
}
