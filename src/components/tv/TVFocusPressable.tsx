import React from 'react';
import { TVFocusable } from './TVFocusable';

export function TVFocusPressable(props: React.ComponentProps<typeof TVFocusable>) {
  return <TVFocusable {...props} />;
}