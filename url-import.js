/**
 * EchoFlow 外部音频直链 (URL) 导入插件
 * 自动在上传框下方注入链接输入框，支持导入在线 MP3/M4A 并自动解析声波断句
 */
(function () {
  function injectUrlImporter() {
    const dropZone = document.getElementById('dropZone');
    if (!dropZone || document.getElementById('urlImportBox')) return;

    // 1. 创建极简输入框 UI
    const box = document.createElement('div');
    box.id = 'urlImportBox';
    box.style.cssText = `
      display: flex;
      gap: 8px;
      margin-top: -8px;
      margin-bottom: 16px;
      background: var(--card, #ffffff);
      padding: 10px 12px;
      border-radius: 14px;
      border: 1px solid var(--border, #e2e8f0);
      box-shadow: 0 2px 10px rgba(0,0,0,0.02);
    `;

    const input = document.createElement('input');
    input.type = 'url';
    input.id = 'audioUrlInput';
    input.placeholder = '🔗 或粘贴在线音频直链 (如 https://.../bbc.mp3)';
    input.style.cssText = `
      flex: 1;
      border: 1px solid var(--border, #e2e8f0);
      background: var(--bg, #f8fafc);
      color: var(--text-main, #1e293b);
      padding: 8px 12px;
      border-radius: 10px;
      font-size: 13px;
      outline: none;
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '导入链接';
    btn.style.cssText = `
      background: var(--primary, #10b981);
      color: #ffffff;
      border: none;
      padding: 8px 14px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    `;

    box.appendChild(input);
    box.appendChild(btn);
    dropZone.parentNode.insertBefore(box, dropZone.nextSibling);

    // 2. 处理链接下载并转为本地 File 对象交给现有引擎解析
    btn.addEventListener('click', async function () {
      const url = input.value.trim();
      if (!url) {
        alert('请先粘贴有效的音频网址（以 http:// 或 https:// 开头）');
        return;
      }

      const oldText = btn.textContent;
      btn.textContent = '⏳ 获取中...';
      btn.disabled = true;

      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('网络响应异常 (' + response.status + ')');

        const blob = await response.blob();
        // 从 URL 提取文件名
        let rawName = url.split('/').pop().split('?')[0] || '在线音频';
        try { rawName = decodeURIComponent(rawName); } catch (e) {}
        if (!/\.(mp3|wav|m4a|ogg|aac)$/i.test(rawName)) {
          rawName += '.mp3';
        }

        // 封装为标准 File 对象，无缝复用现有的 handleFiles 声波断句与本地存储逻辑
        const file = new File([blob], rawName, { type: blob.type || 'audio/mpeg' });

        if (typeof window.handleFiles === 'function') {
          await window.handleFiles([file]);
          input.value = '';
        } else {
          alert('未找到主程序导入函数，请确保 url-import.js 放在 index.html 底部。');
        }
      } catch (err) {
        console.error('音频链接导入失败:', err);
        alert('导入失败！该网站可能开启了防盗链(CORS跨域限制)，或链接已失效。\n\n建议先将音频下载到手机/电脑本地后再导入。');
      } finally {
        btn.textContent = oldText;
        btn.disabled = false;
      }
    });
   if (window.EchoI18n && typeof window.EchoI18n.applyDomTranslations === 'function') {
    window.EchoI18n.applyDomTranslations();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectUrlImporter);
  } else {
    injectUrlImporter();
  }
})();
