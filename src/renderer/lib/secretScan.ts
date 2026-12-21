import { createAnnotationId } from '@shared/pins';
import { findSecretRegions } from '@shared/secrets';
import type { BlurAnnotation, ImageDocument } from '@shared/types';

/** A check that has not answered by then is treated as failed, so sharing is never blocked for good. */
const SCAN_TIMEOUT_MS = 20_000;

/** Finds likely secrets and returns a redaction for each one. Throws if the check cannot run. */
export async function scanForSecrets(doc: ImageDocument): Promise<BlurAnnotation[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Secret check timed out')), SCAN_TIMEOUT_MS);
  });
  try {
    const blocks = await Promise.race([window.pinsnap!.detectTextBlocks(doc.dataUrl), timeout]);
    return findSecretRegions(blocks, doc.width, doc.height).map((region) => ({
      id: createAnnotationId('auto'),
      kind: 'blur',
      auto: true,
      ...region,
    }));
  } finally {
    clearTimeout(timer);
  }
}
