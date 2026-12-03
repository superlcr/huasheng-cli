/** Copy into a Flow's src/title-card.ts and register with its persistent project store. */
import type { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'

export interface TitleState { title: string; revision: number }
export interface TitleStore {
  read(): TitleState
  save(title: string, expectedRevision: number): Promise<TitleState>
}
const uri = 'ui://title-editor/card.html'
const meta = { ui: { resourceUri: uri } }
const result = (state: TitleState) => ({
  content: [{ type: 'text' as const, text: `当前标题：${state.title}` }],
  structuredContent: { ...state },
})

export function registerTitleCard(server: McpServer, store: TitleStore) {
  server.registerResource('title-editor', uri, {}, async () => ({
    contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: html }],
  }))
  server.registerTool('show_title_editor', {
    description: '展示当前项目的标题编辑卡片，让用户修改标题。',
    inputSchema: z.object({}), _meta: meta,
  }, async () => result(store.read()))
  server.registerTool('read_title_editor', {
    description: '重新读取磁盘中的标题和版本。',
    inputSchema: z.object({}),
    _meta: { ui: { ...meta.ui, visibility: ['app'] } },
  }, async () => result(store.read()))
  server.registerTool('save_title_editor', {
    description: '按卡片读取的版本保存标题；项目已变化时返回冲突。',
    inputSchema: z.object({
      title: z.string().trim().min(1).max(80),
      expectedRevision: z.number().int().nonnegative(),
    }),
    _meta: { ui: { ...meta.ui, visibility: ['app'] } },
  }, async ({ title, expectedRevision }) => {
    try { return result(await store.save(title, expectedRevision)) }
    catch (error) {
      return { isError: true, content: [{ type: 'text' as const,
        text: error instanceof Error ? error.message : String(error) }] }
    }
  })
}

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body { font: 15px system-ui; margin: 16px; color: #202124; background: #fff }
label { display: block; margin-bottom: 8px; font-weight: 600 }
input { box-sizing: border-box; width: 100%; padding: 10px; border: 1px solid #bbb; border-radius: 6px }
.actions { display: flex; gap: 8px; margin-top: 12px }
button { padding: 8px 14px; cursor: pointer } button:disabled { cursor: default }
#status { line-height: 1.5; min-height: 24px }
</style></head><body>
<label for="title">视频标题</label><input id="title" maxlength="80" autocomplete="off">
<div class="actions"><button id="save" disabled>保存</button><button id="refresh" disabled>读取当前标题</button></div>
<p id="status" role="status">正在连接项目…</p>
<script>
const input = document.getElementById('title');
const save = document.getElementById('save');
const refresh = document.getElementById('refresh');
const status = document.getElementById('status');
let revision = null, ready = false, busy = false, nextId = 1;
const pending = new Map();
function controls() { save.disabled = !ready || busy || revision === null; refresh.disabled = !ready || busy; }
function send(message) { window.parent.postMessage({ jsonrpc: '2.0', ...message }, '*'); }
function request(method, params) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error('请求未确认。请先读取当前标题，确认结果后再操作。')); }, 20000);
    pending.set(id, { resolve, reject, timeout }); send({ id, method, params });
  });
}
function show(result) {
  if (result.isError) throw new Error((result.content || []).filter(x => x.type === 'text').map(x => x.text).join(' ') || '操作失败');
  const state = result.structuredContent;
  if (!state || typeof state.title !== 'string' || !Number.isSafeInteger(state.revision) || state.revision < 0) throw new Error('项目返回的数据不完整');
  input.value = state.title; revision = state.revision; controls();
}
window.addEventListener('message', event => {
  if (event.source !== window.parent) return;
  const message = event.data;
  if (!message || message.jsonrpc !== '2.0') return;
  if (message.id !== undefined && pending.has(message.id)) {
    const waiter = pending.get(message.id); pending.delete(message.id); clearTimeout(waiter.timeout);
    if (message.error) waiter.reject(new Error(message.error.message || '请求失败')); else waiter.resolve(message.result);
  } else if (message.method === 'ui/notifications/tool-result') {
    // Historical results only populate the card. A live read requires the user's click.
    if (busy) return;
    try { show(message.params); status.textContent = '可编辑标题；历史卡片请先读取当前标题。'; }
    catch (error) { status.textContent = error.message; }
  }
});
async function callTool(name, args) {
  busy = true; controls(); status.textContent = '正在处理…';
  try {
    show(await request('tools/call', { name, arguments: args }));
    status.textContent = name === 'save_title_editor' ? '标题已保存，预览会同步更新。' : '已读取当前标题。';
  } catch (error) { status.textContent = error.message; }
  finally { busy = false; controls(); }
}
refresh.onclick = () => callTool('read_title_editor', {});
save.onclick = () => {
  const title = input.value.trim();
  if (!title) { status.textContent = '请填写标题。'; return; }
  callTool('save_title_editor', { title, expectedRevision: revision });
};
request('ui/initialize', {
  protocolVersion: '2026-01-26', appInfo: { name: 'title-editor', version: '1.0.0' }, appCapabilities: {},
}).then(() => {
  ready = true; send({ method: 'ui/notifications/initialized', params: {} }); controls();
  if (revision === null) status.textContent = '连接成功，请读取当前标题。';
}).catch(error => { status.textContent = error.message; });
</script></body></html>`
