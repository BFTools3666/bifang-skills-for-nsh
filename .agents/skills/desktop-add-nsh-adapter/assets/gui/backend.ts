/** 开发环境的公开后端地址。发布前按部署环境配置此地址和 nsh.json 中的网络权限。 */
export const backendBaseUrl: string = __BACKEND_BASE_URL__;

/** 向当前后端发送相对于 API 基址的请求。调用方负责处理业务响应和取消。 */
export async function requestBackend(path: string, options?: RequestInit): Promise<Response> {
  const base = new URL(backendBaseUrl + '/');
  const target = new URL(path.replace(/^\//u, ''), base);
  if (target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) {
    throw new TypeError('请求路径应位于已配置的 API 基址下');
  }
  return fetch(target.href, { ...options, redirect: 'error' });
}
