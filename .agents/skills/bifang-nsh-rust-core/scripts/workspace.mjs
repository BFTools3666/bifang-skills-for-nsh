export function sharedWorkspace(skillResource) {
  return import(skillResource('rust.core', 'scripts/workspace.mjs').href);
}

export async function initialize(context) {
  return (await sharedWorkspace(context.skillResource)).initialize(context);
}

export async function version(context) {
  return (await sharedWorkspace(context.skillResource)).version(context);
}

export async function renderVersion(context) {
  return (await sharedWorkspace(context.skillResource)).renderVersion(context);
}
