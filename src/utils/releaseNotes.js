function noteItems(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((line) => typeof line === 'string')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function pendingReleaseNotes(native, update, runtimeVersion) {
  if (native) return { version: native.version, items: noteItems(native.notes) };
  const manifest = update?.manifest;
  const version = manifest?.runtimeVersion ?? runtimeVersion;
  const note = manifest?.extra?.expoClient?.extra?.releaseNotes;
  return { version, items: note?.version === version ? noteItems(note?.items) : [] };
}
