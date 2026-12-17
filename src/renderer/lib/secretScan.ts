import { createAnnotationId } from '@shared/pins';
import { findSecretRegions } from '@shared/secrets';
import type { BlurAnnotation, ImageDocument } from '@shared/types';

/** Finds likely secrets and returns a redaction for each one. Throws if the check cannot run. */
export async function scanForSecrets(doc: ImageDocument): Promise<BlurAnnotation[]> {
  const blocks = await window.pinsnap!.detectTextBlocks(doc.dataUrl);
  return findSecretRegions(blocks, doc.width, doc.height).map((region) => ({
    id: createAnnotationId('auto'),
    kind: 'blur',
    auto: true,
    ...region,
  }));
}
