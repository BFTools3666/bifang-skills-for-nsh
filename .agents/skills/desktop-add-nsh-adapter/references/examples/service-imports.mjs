import { registerHooks } from 'node:module';

// Inputs and dependency edges are resolved module URLs, not the spelling of an import.
function trace(entries, allowed) {
  if (!entries.length) throw new Error('empty service set');
  for (const entry of entries) {
    if (!allowed(entry)) throw new Error('forbidden entry: ' + entry);
  }
  const paths = new Map(entries.map(url => [url, [url]]));
  return {
    paths,
    visit(parent, child) {
      const chain = [...paths.get(parent), child];
      if (!allowed(child)) throw new Error('forbidden dependency: ' + chain.join(' -> '));
      if (!paths.has(child)) paths.set(child, chain);
    },
  };
}

// Supply the project's own resolver and syntax tree, including type and lazy edges.
export function checkDeclared(entries, dependencies, allowed) {
  const graph = trace(entries, allowed);
  for (const url of graph.paths.keys()) {
    for (const child of dependencies(url)) graph.visit(url, child);
  }
}

// Call once per fresh process, before any service or helper has been imported.
export async function checkLoaded(entries, allowed) {
  const roots = entries.map(url => import.meta.resolve(url));
  const graph = trace(roots, allowed);
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      const resolved = next(specifier, context);
      if (graph.paths.has(context.parentURL)) graph.visit(context.parentURL, resolved.url);
      return resolved;
    },
  });
  try {
    for (const url of roots) await import(url);
  } finally {
    hooks.deregister();
  }
}
