export type BackendStage = 'dev' | 'test' | 'beta' | 'release';

/** 各阶段的公开后端地址，与同目录 backend.config.json 及 nsh.json 网络权限保持一致。 */
export const backendBaseUrls: Readonly<Partial<Record<BackendStage, string>>> = Object.freeze(__BACKEND_BASE_URLS__);

function currentStage(): BackendStage {
  const stage = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.BIFANG_STAGE;
  if (stage === 'dev' || stage === 'test' || stage === 'beta' || stage === 'release') return stage;
  return 'dev';
}

/** 按指定阶段（默认跟随 BIFANG_STAGE，缺省为 dev）解析后端基址。 */
export function resolveBackendBaseUrl(stage: BackendStage = currentStage()): string {
  const value = backendBaseUrls[stage];
  if (!value) throw new Error(`当前阶段（${stage}）尚未配置后端地址`);
  return value;
}

/** 当前阶段默认公开后端地址。 */
export const backendBaseUrl: string = backendBaseUrls[currentStage()] ?? backendBaseUrls.dev ?? '';

/** 向当前后端发送相对于 API 基址的请求。调用方负责处理业务响应和取消。 */
export async function requestBackend(path: string, options?: RequestInit, stage?: BackendStage): Promise<Response> {
  const baseUrl = resolveBackendBaseUrl(stage);
  const base = new URL(baseUrl + '/');
  const target = new URL(path.replace(/^\//u, ''), base);
  if (target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) {
    throw new TypeError('请求路径应位于已配置的 API 基址下');
  }
  return fetch(target.href, { ...options, redirect: 'error' });
}
