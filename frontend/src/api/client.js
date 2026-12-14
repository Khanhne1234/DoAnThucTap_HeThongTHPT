export async function checkHealth(path, signal) {
  try {
    const response = await fetch(path, { signal, cache: 'no-store' });
    const body = await response.json();
    if (response.ok && body.status === 'ok') {
      return { state: 'success', text: body.message };
    }
    if (response.status === 503 && body.status === 'error') {
      return { state: 'error', text: body.message };
    }
  } catch {
    // A stopped API or an invalid proxy response cannot confirm service health.
  }
  return { state: 'error', text: 'Không nhận được phản hồi hợp lệ' };
}
