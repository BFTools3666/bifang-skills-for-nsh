import { NSH_TARGETS } from './nsh_runtime_policy.mjs';
import { PROFILE_FIELDS } from './nsh_adapter_files.mjs';

const desktopCapabilities = {
  system_tray: 'nsh.tray',
  about_page: 'nsh.about',
  sponsor_page: 'nsh.sponsor',
  single_instance: 'nsh.single-instance',
  deep_link: 'nsh.deep-link',
};

/** 从完整能力计划推导唯一的 NSH 桌面配置和目标集合。 */
export function optionsFromPlan(input, plan) {
  if (!plan || plan.schemaVersion !== 1 || plan.focus || !Array.isArray(plan.steps)) {
    throw new Error('requires a complete bifang-harness plan without --focus');
  }
  const active = new Set(plan.steps.map(step => step.id));
  const nshTargets = NSH_TARGETS.filter(target => active.has('nsh.' + target));
  if (!active.has('nsh.adapter') || !nshTargets.length) throw new Error('select at least one NSH target in the plan');
  if (!input || typeof input !== 'object' || Array.isArray(input) || 'profile' in input || 'nshTargets' in input) {
    throw new Error('plan mode derives profile and nshTargets');
  }
  const { sidebarMode, ...identity } = input;
  if (!nshTargets.includes('desktop')) {
    if (sidebarMode !== undefined) throw new Error('sidebarMode requires nsh.desktop');
    return { ...identity, nshTargets };
  }
  const profile = Object.fromEntries(PROFILE_FIELDS.map(field => [
    field,
    field === 'sidebar_mode' ? (sidebarMode ?? 'detailed')
      : active.has(desktopCapabilities[field]) ? 'enabled' : 'disabled',
  ]));
  const desktopExtensions = {
    ...(active.has('nsh.cli') ? { cli: true } : {}),
    ...(active.has('nsh.mcp') ? { mcp: true } : {}),
  };
  return {
    ...identity, nshTargets, profile,
    ...(Object.keys(desktopExtensions).length ? { desktopExtensions } : {}),
  };
}
