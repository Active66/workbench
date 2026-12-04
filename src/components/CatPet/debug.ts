import { CatDebugAction } from './types';

export const CAT_DEBUG_EVENT = 'cat-pet-debug-action';

export function dispatchCatDebugAction(action: CatDebugAction) {
  window.dispatchEvent(
    new CustomEvent<CatDebugAction>(CAT_DEBUG_EVENT, { detail: action })
  );
}
