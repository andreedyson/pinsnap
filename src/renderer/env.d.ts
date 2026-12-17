import type { PinSnapAPI } from '@shared/types';

declare global {
  interface Window {
    pinsnap: PinSnapAPI;
  }
}
