import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SourceTextModule, SyntheticModule } from 'node:vm';
import { posix } from 'node:path';

export async function loadService(file, dependencies, transform = (source) => source) {
  const source = await readFile(new URL(`../src/services/${file}`, import.meta.url), 'utf8');
  const module = new SourceTextModule(transform(source));
  await module.link(async (name) => {
    const values =
      dependencies[name] ??
      (name.startsWith('.')
        ? await loadService(posix.join(posix.dirname(file), name) + '.js', dependencies)
        : undefined);
    assert.ok(values, `Missing dependency: ${name}`);
    return new SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value);
    });
  });
  await module.evaluate();
  return module.namespace;
}
