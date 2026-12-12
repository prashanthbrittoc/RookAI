/*
useUsage hook (frontend).
Fetches the user's free-plan quota (used, remaining, reset time) once when the component loads,
for the usage badge. Returns null until it arrives.
If the request fails, it stays null quietly, since the badge is a nice-to-have.
The request is cancelled if the component unmounts first.
*/

import { useEffect, useState } from 'react';
import { getUsage } from '../api/games';

export function useUsage() {
  const [quota, setQuota] = useState(null);
  useEffect(() => {
    const c = new AbortController();
    getUsage(c.signal).then(setQuota).catch(() => {});   // the badge is a nice-to-have: failures stay quiet
    return () => c.abort();
  }, []);
  return quota;
}