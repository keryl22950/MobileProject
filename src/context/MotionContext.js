import { createContext, useContext } from 'react';

export const MotionContext = createContext(true);

export function useMotionPreference() {
  return useContext(MotionContext);
}
