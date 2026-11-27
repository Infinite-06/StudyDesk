type AIRequest = {
  prompt: string;
  requestId?: string;
  settings?: Record<string, string>;
  baseUrl?: string;
  key?: string;
  apiKey?: string;
  model?: string;
};
const running = new Map<string, AbortController>();
export function cancelAI(id: string) {
  running.get(id)?.abort();
}
export async function explain(request: AIRequest): Promise<string> {
  if (
    !request ||
    typeof request.prompt !== "string" ||
    !request.prompt.trim() ||
    request.prompt.length > 80000
  )
    throw Error("AI 请求内容为空或过长");
  const settings = request.settings || request;
  const base = (settings.baseUrl || "https://api.deepseek.com").replace(
    /\/+$/,
    "",
  );
  let url: URL;
  try {
    url = new URL(
      base.endsWith("/chat/completions") ? base : base + "/chat/completions",
    );
  } catch {
    throw Error("API 地址格式无效");
  }
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw Error("API 地址须使用 HTTP 或 HTTPS，且不能包含账号密码");
  const key = settings.key || settings.apiKey;
  if (typeof key !== "string" || !key.trim()) throw Error("请填写 API Key");
  const controller = new AbortController();
  const id = request.requestId || crypto.randomUUID();
  running.set(id, controller);
  const timeout = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify({
        model: settings.model || "deepseek-chat",
        messages: [{ role: "user", content: request.prompt }],
      }),
    });
    if (!response.ok)
      throw Error(
        response.status === 401
          ? "API Key 无效或已过期"
          : response.status === 429
            ? "AI 服务请求过于频繁或余额不足，请稍后重试"
            : "AI 服务请求失败，状态码 " + response.status,
      );
    const result: any = await response.json();
    const content = result.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw Error("AI 接口返回了无法识别的内容");
    return content;
  } catch (error: any) {
    if (controller.signal.aborted) throw Error("AI 请求已取消或超过 90 秒");
    if (error instanceof TypeError)
      throw Error("无法连接 AI 服务，请检查网络与 API 地址");
    throw error;
  } finally {
    clearTimeout(timeout);
    running.delete(id);
  }
}
