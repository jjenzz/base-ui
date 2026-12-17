'use client';
import * as React from 'react';
import { useStableCallback } from '@base-ui/utils/useStableCallback';

export function useRequiredContext<T>(context: React.Context<T | undefined>): T {
  const value = React.useContext(context);
  if (value === undefined) {
    throw new Error(
      `Base UI: The part cannot read its context. Place it inside <${context.displayName}>.`,
    );
  }
  return value;
}

// Parts can dispatch from events and effects without subscribing to the handler's inputs.
export function useDispatch<Action>(handleAction: React.Dispatch<Action>) {
  return useStableCallback(handleAction);
}
