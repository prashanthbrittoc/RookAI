/*
useDocumentTitle hook (frontend).
Sets the browser tab title for the current page, e.g. "Analysis · RookAI".
If no title is given, it uses the default "RookAI: Your coach next Door!".
Updates whenever the title changes.
*/

import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · RookAI` : 'RookAI: Your coach next Door!';
  }, [title]);
}