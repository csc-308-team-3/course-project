import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import styles from './WeekSelector.module.css';

function weekAt(value, offset) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + offset * 7);

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function weekLabel(value) {
  const format = (dateValue) => {
    const [year, month, day] = dateValue.split('-').map(Number);

    return new Date(year, month - 1, day, 12).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const [year, month, day] = value.split('-').map(Number);
  const end = new Date(year, month - 1, day, 12);
  end.setDate(end.getDate() + 6);

  const endValue = [
    end.getFullYear(),
    String(end.getMonth() + 1).padStart(2, '0'),
    String(end.getDate()).padStart(2, '0'),
  ].join('-');

  return `${format(value)} – ${format(endValue)}`;
}

function WeekList({ selectedWeek, onSelect, onClose, id }) {
  const [range, setRange] = useState({ first: -12, last: 12 });
  const [activeOffset, setActiveOffset] = useState(0);
  const listRef = useRef(null);
  const previousHeight = useRef(null);
  const revealActive = useRef(true);

  const options = Array.from(
    { length: range.last - range.first + 1 },
    (_, index) => {
      const offset = range.first + index;
      return { offset, value: weekAt(selectedWeek, offset) };
    },
  );

  useLayoutEffect(() => {
    const list = listRef.current;

    if (previousHeight.current !== null) {
      list.scrollTop += list.scrollHeight - previousHeight.current;
      previousHeight.current = null;
    }

    if (revealActive.current) {
      list
        .querySelector(`[data-offset="${activeOffset}"]`)
        ?.scrollIntoView?.({ block: 'nearest' });
      revealActive.current = false;
    }
  }, [range, activeOffset]);

  useEffect(() => {
    listRef.current.focus();
  }, []);

  function moveActive(offset) {
    revealActive.current = true;
    setRange((current) => ({
      first: Math.min(current.first, offset - 5),
      last: Math.max(current.last, offset + 5),
    }));
    setActiveOffset(offset);
  }

  function handleKeyDown(event) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveActive(activeOffset + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(activeOffset - 1);
        break;
      case 'PageDown':
        event.preventDefault();
        moveActive(activeOffset + 12);
        break;
      case 'PageUp':
        event.preventDefault();
        moveActive(activeOffset - 12);
        break;
      case 'Home':
        event.preventDefault();
        moveActive(range.first);
        break;
      case 'End':
        event.preventDefault();
        moveActive(range.last);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        onSelect(weekAt(selectedWeek, activeOffset));
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        onClose();
        break;
      default:
        break;
    }
  }

  function handleScroll(event) {
    const list = event.currentTarget;

    // Ignore environments without real layout, such as jsdom.
    if (list.clientHeight === 0) return;

    if (list.scrollTop < 32) {
      if (previousHeight.current !== null) return;
      previousHeight.current = list.scrollHeight;
      setRange((current) => ({
        ...current,
        first: current.first - 12,
      }));
    } else if (list.scrollTop + list.clientHeight >= list.scrollHeight - 32) {
      setRange((current) => ({
        ...current,
        last: current.last + 12,
      }));
    }
  }

  return (
    <div
      id={id}
      ref={listRef}
      role="listbox"
      aria-label="Weeks"
      aria-activedescendant={`${id}-week-${activeOffset}`}
      tabIndex={-1}
      className={styles.weekList}
      onKeyDown={handleKeyDown}
      onScroll={handleScroll}
    >
      {options.map(({ offset, value }) => (
        <div
          key={value}
          id={`${id}-week-${offset}`}
          role="option"
          aria-selected={value === selectedWeek}
          data-offset={offset}
          className={[
            styles.weekOption,
            offset === activeOffset ? styles.activeOption : '',
          ].join(' ')}
          onClick={() => onSelect(value)}
        >
          {weekLabel(value)}
        </div>
      ))}
    </div>
  );
}

export default function WeekSelector({ selectedWeek, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!open) return undefined;

    function handleOutsideClick(event) {
      if (!containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
    };
  }, [open]);

  function closeAndFocus() {
    setOpen(false);
    buttonRef.current.focus();
  }

  function selectWeek(value) {
    onChange(value);
    closeAndFocus();
  }

  return (
    <div
      ref={containerRef}
      className={styles.weekPicker}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.weekSelector}
        aria-label={`Choose a week: ${weekLabel(selectedWeek)}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {weekLabel(selectedWeek)}
        <span aria-hidden="true"> ▼</span>
      </button>

      {open && (
        <WeekList
          id={id}
          selectedWeek={selectedWeek}
          onSelect={selectWeek}
          onClose={closeAndFocus}
        />
      )}
    </div>
  );
}
