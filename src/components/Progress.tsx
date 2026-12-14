import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';

/**
 * iOS style loading bar. It runs on every page change and while data loads,
 * then fills to the end and fades away.
 */
export function Progress() {
  const { pathname, search } = useLocation();
  const { loading } = useStore();
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };

    const start = () => {
      clear();
      setVisible(true);
      setValue(8);
      timers.current.push(window.setTimeout(() => setValue(42), 90));
      timers.current.push(window.setTimeout(() => setValue(72), 320));
      timers.current.push(window.setTimeout(() => setValue(90), 700));
    };

    const finish = () => {
      clear();
      setValue(100);
      timers.current.push(
        window.setTimeout(() => {
          setVisible(false);
          timers.current.push(window.setTimeout(() => setValue(0), 260));
        }, 240),
      );
    };

    start();
    if (!loading) {
      const settle = window.setTimeout(finish, 760);
      return () => {
        window.clearTimeout(settle);
        clear();
      };
    }
    return clear;
  }, [pathname, search, loading]);

  return (
    <div className={`progress-track ${visible ? 'is-on' : ''}`} aria-hidden="true">
      <span className="progress-fill" style={{ width: `${value}%` }} />
    </div>
  );
}
