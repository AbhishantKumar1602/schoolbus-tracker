import React from 'react';
import { CursorClickLayer } from './CursorClickLayer';
import { ShowcaseBackdrop, type ShowcaseBackdropVariant } from './ShowcaseBackdrop';

export interface ShowcaseEffectsProps {
  variant: ShowcaseBackdropVariant;
  backdropPaused?: boolean;
  cursorIntensity?: 'full' | 'subtle';
  cursorDisabled?: boolean;
}

export const ShowcaseEffects: React.FC<ShowcaseEffectsProps> = ({
  variant,
  backdropPaused = false,
  cursorIntensity = 'full',
  cursorDisabled = false,
}) => {
  return (
    <>
      <ShowcaseBackdrop variant={variant} paused={backdropPaused} />
      <CursorClickLayer
        intensity={cursorIntensity}
        disabled={cursorDisabled}
      />
    </>
  );
};

export type { ShowcaseBackdropVariant };
