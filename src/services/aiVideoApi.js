// Local development only; production builds do not contact a local GPU.
export const AI_STUDIO_ENABLED = import.meta.env.DEV;
const prefix = '/api/ai';
async function request(path, options = {}) {
  const response = await fetch(`${prefix}${path}`, { ...options, cache: 'no-store' });
  let body;
  try { body = await response.json(); } catch { throw new Error('Không kết nối được backend AI. Hãy mở Terminal backend.'); }
  if (!response.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Yêu cầu xử lý thất bại.');
  return body;
}
export const getAIHealth = () => request('/health');
export const getAIJob = id => request(`/jobs/${encodeURIComponent(id)}`);
export const cancelAIJob = id => request(`/jobs/${encodeURIComponent(id)}/cancel`, {method:'POST',headers:{'X-Nocturne-Local':'1'}});
export function submitAIJob({file,start,duration,resolution,fps,mode}) {
  const data = new FormData();
  for (const [k,v] of Object.entries({video:file,start,duration,resolution,fps,mode})) data.append(k,v);
  return request('/jobs', {method:'POST',headers:{'X-Nocturne-Local':'1'},body:data});
}
