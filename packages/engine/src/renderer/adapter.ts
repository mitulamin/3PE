/**
 * Which adapter to draw with.
 *
 * On a hybrid laptop the discrete GPU can render, but the page compositor
 * runs on the integrated GPU. A canvas produced on the other GPU is displayed
 * with the wrong tiling, so a correct frame shows up as speckled bands.
 * `low-power` is the display GPU. `high-performance` is the fallback when the
 * machine has no integrated adapter, or when the integrated one is only a
 * software fallback.
 */
export type AdapterPreference = 'low-power' | 'high-performance' | 'default';

export const ADAPTER_ATTEMPT_ORDER = ['low-power', 'high-performance', 'default'] as const;

export interface AdapterCandidate {
  preference: AdapterPreference;
  fallback: boolean;
}

/** First real adapter in attempt order. A software fallback is used only when nothing else exists. */
export function chooseAdapter(candidates: readonly AdapterCandidate[]): AdapterCandidate | null {
  return candidates.find((candidate) => !candidate.fallback) ?? candidates[0] ?? null;
}

export function describeAdapter(
  info: { vendor?: string; architecture?: string; device?: string; description?: string },
  preference: string,
): string {
  const description = info.description?.trim();
  const parts = [info.vendor, info.architecture, info.device]
    .map((part) => part?.trim())
    .filter((part): part is string => !!part);
  const name = description || parts.join(' ') || 'unknown adapter';
  return `${name} (${preference})`;
}

export async function requestPresentableAdapter(
  gpu: GPU,
): Promise<{ adapter: GPUAdapter; preference: AdapterPreference } | null> {
  const found: { adapter: GPUAdapter; preference: AdapterPreference }[] = [];
  for (const preference of ['low-power', 'high-performance'] as const) {
    const adapter = await gpu.requestAdapter({ powerPreference: preference });
    if (adapter) found.push({ adapter, preference });
  }
  if (found.length === 0) {
    const adapter = await gpu.requestAdapter();
    if (!adapter) return null;
    found.push({ adapter, preference: 'default' });
  }
  const choice = chooseAdapter(
    found.map((entry) => ({
      preference: entry.preference,
      fallback: entry.adapter.info.isFallbackAdapter === true,
    })),
  );
  if (!choice) return null;
  return (
    found.find(
      (entry) =>
        entry.preference === choice.preference &&
        (entry.adapter.info.isFallbackAdapter === true) === choice.fallback,
    ) ??
    found[0] ??
    null
  );
}
