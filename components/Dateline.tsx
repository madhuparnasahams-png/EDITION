'use client';

import { useEffect, useState } from 'react';

const format = () =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

// Today's date under the masthead, like a newspaper. It is read from the
// reader's own device, so it follows their country's time. Filled in after
// loading (the server doesn't know their day); the line keeps its height.
export default function Dateline() {
  const [today, setToday] = useState('');

  useEffect(() => {
    const update = () => setToday(format());
    update();
    // A tab left open overnight catches up when it is looked at again.
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  return <p className="h-4 text-[12px] xl:text-[14px] leading-4 whitespace-nowrap text-black dark:text-white opacity-80">{today}</p>;
}
