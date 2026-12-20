import React, { useMemo, useState, useRef, useEffect } from 'react';
import './SearchBar.css';

const WEEKDAYS = ['LU', 'MA', 'MI', 'JU', 'VI', 'SA', 'DO'];
const MONTHS = [
  'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
  'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
];

function toDateKey(dateInput) {
  if (!dateInput) return '';
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return dateInput;
  }
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatCompactPrice(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount) || amount <= 0) return '';
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}K`;
  }
  return String(Math.round(amount));
}

function formatCurrencyTag(amount, currency) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '';
  const formatted = amount.toLocaleString('es-AR');
  return currency === 'USD' ? `US$${formatted}` : `$${formatted}`;
}

function getDepartureAmount(priceItem, currency) {
  const amounts = priceItem?.amounts || {};
  if (currency === 'USD') {
    return typeof amounts.usd === 'number' ? amounts.usd : null;
  }
  return typeof amounts.ars === 'number' ? amounts.ars : null;
}

function parseYearMonth(dateKey) {
  const [y, m] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

export function SearchBar({
  packages = [],
  onFilter,
  onSearch,
  initialFilters = {},
  className = ''
}) {
  const [filters, setFilters] = useState({
    origin: '',
    destination: '',
    departureDate: '',
    currency: 'ARS',
    ...initialFilters
  });

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const initialMonth = useMemo(() => {
    if (initialFilters.departureDate && /^\d{4}-\d{2}-\d{2}$/.test(initialFilters.departureDate)) {
      return parseYearMonth(initialFilters.departureDate);
    }
    return new Date(2027, 3, 1);
  }, [initialFilters.departureDate]);

  const [viewMonth, setViewMonth] = useState(initialMonth);
  const calendarRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target)) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const options = useMemo(() => {
    const origins = new Set();
    const destinations = new Set();

    packages.forEach((pkg) => {
      if (pkg.origin) origins.add(pkg.origin.trim());
      if (pkg.destination) destinations.add(pkg.destination.trim());
    });

    return {
      origins: Array.from(origins).sort(),
      destinations: Array.from(destinations).sort()
    };
  }, [packages]);

  const priceByDate = useMemo(() => {
    const map = new Map();

    packages.forEach((pkg) => {
      if (filters.origin && pkg.origin?.trim().toLowerCase() !== filters.origin.trim().toLowerCase()) return;
      if (filters.destination && pkg.destination?.trim().toLowerCase() !== filters.destination.trim().toLowerCase()) return;

      (pkg.circuits || []).forEach((circuit) => {
        (circuit.hotels || []).forEach((hotel) => {
          (hotel.departures || []).forEach((dep) => {
            const key = toDateKey(dep.date);
            if (!key) return;

            let minForDep = Infinity;
            (dep.prices || []).forEach((p) => {
              const val = getDepartureAmount(p, filters.currency);
              if (typeof val === 'number' && val > 0 && val < minForDep) {
                minForDep = val;
              }
            });

            if (minForDep !== Infinity) {
              const prev = map.get(key);
              if (!prev || minForDep < prev) {
                map.set(key, minForDep);
              }
            }
          });
        });
      });
    });

    return map;
  }, [packages, filters.origin, filters.destination, filters.currency]);

  const availableDates = useMemo(() => {
    return Array.from(priceByDate.keys()).sort();
  }, [priceByDate]);

  const filteredPackages = useMemo(() => {
    return packages.filter((pkg) => {
      if (filters.origin && pkg.origin?.trim().toLowerCase() !== filters.origin.trim().toLowerCase()) return false;
      if (filters.destination && pkg.destination?.trim().toLowerCase() !== filters.destination.trim().toLowerCase()) return false;

      if (filters.departureDate) {
        const hasDate = (pkg.circuits || []).some((circuit) =>
          (circuit.hotels || []).some((hotel) =>
            (hotel.departures || []).some((dep) => toDateKey(dep.date) === filters.departureDate)
          )
        );
        if (!hasDate) return false;
      }

      return true;
    });
  }, [packages, filters.origin, filters.destination, filters.departureDate]);

  const prevRouteRef = useRef({
    origin: filters.origin,
    destination: filters.destination
  });

  useEffect(() => {
    const routeChanged =
      prevRouteRef.current.origin !== filters.origin ||
      prevRouteRef.current.destination !== filters.destination;

    prevRouteRef.current = {
      origin: filters.origin,
      destination: filters.destination
    };

    if (!routeChanged) return;

    setFilters((prev) => {
      const stillValid = prev.departureDate && priceByDate.has(prev.departureDate);
      if (stillValid) return prev;
      return { ...prev, departureDate: '' };
    });

    if (availableDates.length > 0) {
      setViewMonth(parseYearMonth(availableDates[0]));
    }
  }, [filters.origin, filters.destination, priceByDate, availableDates]);

  const updateFilter = (field, value) => {
    setFilters((prev) => {
      const next = { ...prev, [field]: value };
      if (onFilter) onFilter(next, filteredPackages);
      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setCalendarOpen(false);
    setMobileMenuOpen(false);
    if (onSearch) {
      onSearch(filters, filteredPackages);
    }
  };

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const startOffset = (firstDay.getDay() + 6) % 7;
    const totalDays = lastDay.getDate();
    const cells = [];

    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ empty: true, key: `empty-${i}` });
    }

    for (let day = 1; day <= totalDays; day += 1) {
      const y = String(year);
      const m = String(month + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      const key = `${y}-${m}-${d}`;
      const minPrice = priceByDate.get(key);
      cells.push({
        empty: false,
        key,
        day,
        minPrice,
        hasDeparture: typeof minPrice === 'number'
      });
    }

    return cells;
  }, [viewMonth, priceByDate]);

  const hasRouteSelected = Boolean(filters.origin.trim() || filters.destination.trim());

  return (
    <section
      className={`nyc-searchbar ${mobileMenuOpen ? 'is-mobile-open' : ''} ${className}`}
      aria-label="Buscador de paquetes"
    >
      {/* Botón hamburguesa solo visible en móvil */}
  {/* Botón hamburguesa solo visible en móvil / tablet */}
      <button
        type="button"
        className={`nyc-mobile-toggle ${mobileMenuOpen ? 'is-open' : ''}`}
        onClick={() => setMobileMenuOpen((prev) => !prev)}
        aria-expanded={mobileMenuOpen}
        aria-label={mobileMenuOpen ? 'Cerrar buscador' : 'Abrir buscador'}
      >
        <span className="nyc-hamburger" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      <form className="nyc-searchbar__form" onSubmit={handleSubmit}>
        <div className="nyc-searchbar__row nyc-searchbar__row--three">
          <div className="nyc-field">
            <label htmlFor="sb-origin">Origen</label>
            <input
              id="sb-origin"
              type="text"
              list="sb-origins-list"
              placeholder="Ej. Buenos Aires"
              value={filters.origin}
              onChange={(e) => updateFilter('origin', e.target.value)}
            />
            <datalist id="sb-origins-list">
              {options.origins.map((orig) => (
                <option key={orig} value={orig} />
              ))}
            </datalist>
          </div>

          <div className="nyc-field">
            <label htmlFor="sb-destination">Destino</label>
            <input
              id="sb-destination"
              type="text"
              list="sb-destinations-list"
              placeholder="Ej. Bariloche, Caribe"
              value={filters.destination}
              onChange={(e) => updateFilter('destination', e.target.value)}
            />
            <datalist id="sb-destinations-list">
              {options.destinations.map((dest) => (
                <option key={dest} value={dest} />
              ))}
            </datalist>
          </div>

          <div className="nyc-field nyc-field--calendar" ref={calendarRef}>
            <label htmlFor="sb-date-trigger">Salida</label>
            <button
              id="sb-date-trigger"
              type="button"
              className="nyc-date-trigger"
              onClick={() => {
                if (!calendarOpen && !filters.departureDate && availableDates.length > 0) {
                  setViewMonth(parseYearMonth(availableDates[0]));
                }
                setCalendarOpen((o) => !o);
              }}
            >
              <span>
                {filters.departureDate ||
                  (hasRouteSelected && availableDates.length > 0
                    ? `${availableDates.length} salidas disp.`
                    : 'Elegí fecha')}
              </span>
              {filters.departureDate && priceByDate.get(filters.departureDate) && (
                <small className="nyc-date-badge">
                  {formatCurrencyTag(priceByDate.get(filters.departureDate), filters.currency)}
                </small>
              )}
            </button>

            {calendarOpen && (
              <div className="nyc-calendar-popover" role="dialog" aria-label="Calendario de salidas">
                {availableDates.length > 0 && (
                  <div className="nyc-calendar__quick-dates">
                    {availableDates.slice(0, 4).map((key) => {
                      const [, m, d] = key.split('-');
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`nyc-quick-chip ${filters.departureDate === key ? 'is-active' : ''}`}
                          onClick={() => {
                            updateFilter('departureDate', key);
                            setCalendarOpen(false);
                          }}
                        >
                          {d}/{m} · {formatCompactPrice(priceByDate.get(key))}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="nyc-calendar__header">
                  <button
                    type="button"
                    className="nyc-calendar__nav"
                    aria-label="Mes anterior"
                    onClick={() =>
                      setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
                    }
                  >
                    ‹
                  </button>
                  <strong className="nyc-calendar__title">
                    {MONTHS[viewMonth.getMonth()]} {viewMonth.getFullYear()}
                  </strong>
                  <button
                    type="button"
                    className="nyc-calendar__nav"
                    aria-label="Mes siguiente"
                    onClick={() =>
                      setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
                    }
                  >
                    ›
                  </button>
                </div>

                <div className="nyc-calendar__weekdays">
                  {WEEKDAYS.map((wd) => (
                    <span key={wd}>{wd}</span>
                  ))}
                </div>

                <div className="nyc-calendar__grid">
                  {calendarDays.map((cell) => {
                    if (cell.empty) {
                      return <span key={cell.key} className="nyc-calendar__empty" />;
                    }
                    const isSelected = filters.departureDate === cell.key;
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        disabled={!cell.hasDeparture && !isSelected}
                        onClick={() => {
                          updateFilter('departureDate', isSelected ? '' : cell.key);
                          setCalendarOpen(false);
                        }}
                        className={[
                          'nyc-calendar__day',
                          isSelected ? 'is-selected' : '',
                          !cell.hasDeparture ? 'is-disabled' : ''
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <span className="nyc-calendar__day-num">{cell.day}</span>
                        {cell.hasDeparture && (
                          <span className="nyc-calendar__day-price">
                            {formatCompactPrice(cell.minPrice)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {filters.departureDate && (
                  <div className="nyc-calendar__footer">
                    <button
                      type="button"
                      className="nyc-link-btn"
                      onClick={() => {
                        updateFilter('departureDate', '');
                        setCalendarOpen(false);
                      }}
                    >
                      Limpiar fecha
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="nyc-searchbar__actions">
            <button type="submit" className="nyc-btn nyc-btn--primary">
              Buscar
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

export default SearchBar;