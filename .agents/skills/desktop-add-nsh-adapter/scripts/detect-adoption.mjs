import path from 'node:path';
import { NSH_TARGETS } from './nsh_runtime_policy.mjs';

export function detect({ directory, technologies, configPaths, cargoFacts, files }) {
  if (!technologies.has('NSH')) return null;
  const configPath = configPaths.nsh;
  files.mark('Cargo.toml');
  files.mark(path.posix.join(directory, 'App.tsx'));
  const config = configPath ? files.readJson(configPath) : null;
  const configuredTargets = cargoFacts.list('nsh-targets');
  const selection = NSH_TARGETS.filter(target => configuredTargets.includes(target)).map(target => 'nsh.' + target);
  if (selection.includes('nsh.desktop')) {
    if (config?.singleInstance === true) selection.push('nsh.single-instance');
    if (cargoFacts.projectId && Array.isArray(config?.schemes) &&
        config.schemes.includes('app-' + cargoFacts.projectId.replaceAll('_', '-'))) selection.push('nsh.deep-link');
    if (config?.application?.quitMode === 'explicit') selection.push('nsh.tray');
    if (files.mark(path.posix.join(directory, 'about.tsx'))) selection.push('nsh.about');
    if (files.mark(path.posix.join(directory, 'sponsor.tsx'))) selection.push('nsh.sponsor');
  }
  const ready = configPath && selection.length && cargoFacts.interfaces.includes('nsh');
  return { selection, targets: cargoFacts.platforms, ...(ready ? {} : {
    reason: '需要 Harness Cargo 工作区接口元数据及宿主配置，并声明 NSH 目标',
  }) };
}
