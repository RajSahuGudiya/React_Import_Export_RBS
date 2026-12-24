import { useState } from 'react';

/** The last non-null value, so a dialog keeps its text during the close animation. */
export function useRetained<T>(value: T | null): T | null {
  const [retained, setRetained] = useState(value);
  if (value !== null && value !== retained) setRetained(value);
  return value ?? retained;
}
