import path from 'node:path';
import { NSH_TARGETS, nshDesktopOptions } from './nsh_runtime_policy.mjs';

export function detect({ directory, technologies, configPaths, cargoFacts, files }) {
  if (!technologies.has('NSH')) return null;
  const configPath = configPaths.nsh;
  files.mark('Cargo.toml');
  files.mark(path.posix.join(directory, 'App.tsx'));
  const config = configPath ? files.readJson(configPath) : null;
  const configuredTargets = cargoFacts.list('nsh-targets');
  const selection = NSH_TARGETS.filter(target => configuredTargets.includes(target)).map(target => 'nsh.' + target);
  if (selection.includes('nsh.desktop')) {
    const options = nshDesktopOptions(config, cargoFacts.projectId, page => files.mark(path.posix.join(directory, page)));
    selection.push(...options.filter(([, enabled]) => enabled).map(([id]) => id));
    const native = files.readText(path.posix.join(directory, 'Cargo.toml')) ?? '';
    const dispatch = files.readText(path.posix.join(directory, 'src/lib.rs')) ?? '';
    if (/^\s*clap(?:\s*=|\.workspace\s*=)/mu.test(native) && /\bcli\b/u.test(dispatch)) selection.push('nsh.cli');
    if (/^\s*rmcp(?:\s*=|\.workspace\s*=)/mu.test(native) && /\bmcp\b/u.test(dispatch)) selection.push('nsh.mcp');
  }
  const ready = configPath && selection.length && cargoFacts.interfaces.includes('nsh');
  return { selection, targets: cargoFacts.platforms, ...(ready ? {} : {
    reason: '需要 Harness Cargo 工作区接口元数据及宿主配置，并声明 NSH 目标',
  }) };
}
