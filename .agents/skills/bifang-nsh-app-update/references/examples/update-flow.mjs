// 独立示例。bridge 由宿主提供，不是 nsh/updater 的公开接口。
// identity 由可信元数据绑定来源、目标和包内容。每个运行环境共用一个调度入口。
export function updateFlow(bridge) {
  let pending;
  function run(action, task, identity) {
    // 明确撤回可等待在途写入结束，不能因更新器忙而丢失。后续操作不得插队。
    if (pending && action !== 'withdraw') {
      const same = action === 'check' || (action === 'confirm' && identity === pending.identity);
      if (same && pending.action === action) return pending.promise;
      return Promise.resolve({ status: 'busy' }); // 旧点击不排队
    }
    const previous = pending?.promise ?? Promise.resolve();
    const promise = previous.then(task, task).finally(() => {
      if (pending?.promise === promise) pending = undefined;
    });
    pending = { action, promise, identity };
    return promise;
  }

  async function inspect() {
    const shell = bridge.shellInfo();
    if (!bridge.acceptsShell(shell)) return { status: 'needs-shell' };
    const active = bridge.runningPackage()?.build ?? shell.build;
    // check 在同一宿主复查签名清单和运行时要求，返回可信候选或 null。
    const offer = await bridge.check();
    if (!offer || offer.build <= Math.max(shell.build, active)) return { status: 'none' };
    if (!offer.identity) throw new Error('Missing verified identity');
    return { status: 'available', offer };
  }

  return {
    check: () => run('check', inspect),
    confirm: identity => run('confirm', async () => {
      const result = await inspect();
      if (result.status !== 'available') return result;
      if (result.offer.identity !== identity) return { status: 'changed', offer: result.offer };
      if (!await bridge.hasVerifiedStage(identity)) {
        // 保留其他暂存包作为可能的基线。由框架选补丁、验签，宿主核对最终身份。
        await bridge.downloadAndVerify(identity);
      }
      return { status: 'staged', identity };
    }, identity),
    // 仅显式撤回可调用。宿主在同一临界区内核对身份并操作，替换后返回 false。
    withdraw: identity => run('withdraw', () => bridge.discardIfCurrent(identity)),
    restart: identity => run('restart', () => bridge.restartIfCurrent(identity)),
  };
}

// 已完成宿主 API 初始化和扩展下载。保留 install 拒绝，也处理已完成的失败结果。
export async function installChecked(extensions, id) {
  const result = await extensions.install(id);
  if (!result.ok) throw result.error ?? new Error('Extension activation failed');
  return result;
}
