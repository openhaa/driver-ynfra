// Liga o site dryver à extensão. O site só pode pedir uma coisa: ler as corridas da Uber.
document.documentElement.dataset.dryverExtensao = chrome.runtime.getManifest().version;
try { chrome.runtime.sendMessage({ manter: true }).catch(() => {}); } catch { /* extensão recarregada */ }
addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.dryver !== 'coletar-uber') return;
  const { id, params } = e.data;
  const responde = (m) => postMessage({ dryver: 'extensao', id, ...m }, location.origin);
  let porta, fim = false;
  try { porta = chrome.runtime.connect({ name: 'uber' }); }
  catch { return responde({ tipo: 'erro', erro: 'recarregar' }); }  // a extensão foi atualizada com o site aberto
  porta.onMessage.addListener((m) => { if (m.tipo !== 'andamento') fim = true; responde(m); });
  porta.onDisconnect.addListener(() => { if (!fim) responde({ tipo: 'erro', erro: 'interrompida' }); });
  porta.postMessage({ semanas: params?.semanas || [], conhecidas: params?.conhecidas || [] });
});
