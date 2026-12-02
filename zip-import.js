/**
 * EchoFlow 本地 ZIP 压缩包一键解压批量导入 + 网盘导入指引插件 (zip-import.js)
 * 架构：纯前端 Local-First，内置原生 ZIP 字节流解压引擎，零外部 CDN 依赖，断网离线可用
 */
(function () {
  const AUDIO_EXT_REGEX = /\.(mp3|wav|m4a|ogg|aac|flac)$/i;

  function getAudioMimeType(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const map = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      m4a: 'audio/mp4',
      ogg: 'audio/ogg',
      aac: 'audio/aac',
      flac: 'audio/flac'
    };
    return map[ext] || 'audio/mpeg';
  }

  // 1. 内置原生 ZIP 解压引擎（零外部依赖，离线可用）
  async function extractAudiosFromZip(zipFile) {
    const buf = await zipFile.arrayBuffer();
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);
    const decoder = new TextDecoder('utf-8');
    const results = [];
    let offset = 0;

    while (offset + 30 <= bytes.length) {
      const sig = view.getUint32(offset, true);
      if (sig !== 0x04034b50) break;
      const method = view.getUint16(offset + 8, true);
      const compSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const rawName = decoder.decode(bytes.slice(offset + 30, offset + 30 + nameLen));
      const dataStart = offset + 30 + nameLen + extraLen;
      const dataEnd = dataStart + compSize;
      offset = dataEnd;

      const fileName = rawName.split('/').pop();
      if (
        rawName.endsWith('/') ||
        rawName.includes('__MACOSX/') ||
        fileName.startsWith('._') ||
        !AUDIO_EXT_REGEX.test(fileName)
      ) {
        continue;
      }

      const compressedData = bytes.slice(dataStart, dataEnd);
      let fileBlob;
      if (method === 0) {
        fileBlob = new Blob([compressedData], { type: getAudioMimeType(fileName) });
      } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(compressedData);
        writer.close();
        const decompressedBuf = await new Response(ds.readable).arrayBuffer();
        fileBlob = new Blob([decompressedBuf], { type: getAudioMimeType(fileName) });
      } else {
        throw new Error('当前浏览器不支持该压缩算法，请使用新版 Chrome 或 Safari');
      }
      results.push(new File([fileBlob], fileName, { type: getAudioMimeType(fileName) }));
    }

    results.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    return results;
  }

  // 2. 拦截并增强现有的 window.handleFiles，无缝支持 .zip 与普通音频混合导入
  function hookZipSupport() {
    const origHandleFiles = window.handleFiles;
    if (typeof origHandleFiles !== 'function') {
      setTimeout(hookZipSupport, 200);
      return;
    }

    window.handleFiles = async function (fileList) {
      if (!fileList || fileList.length === 0) return;
      const files = Array.from(fileList);
      const zipFiles = files.filter(f => f.name.toLowerCase().endsWith('.zip'));

      if (zipFiles.length === 0) {
        return origHandleFiles.apply(this, arguments);
      }

      const normalAudioFiles = files.filter(f => !f.name.toLowerCase().endsWith('.zip'));
      const badge = document.getElementById('statusBadge');
      const oldBadgeText = badge ? badge.textContent : '';

      try {
        if (badge) badge.textContent = '📦 正在本地解压 ZIP 听力合集，请稍候...';
        const extractedAudios = [];

        for (const zipFile of zipFiles) {
          const filesInZip = await extractAudiosFromZip(zipFile);
          extractedAudios.push(...filesInZip);
        }

        const finalFiles = [...normalAudioFiles, ...extractedAudios];
        if (finalFiles.length === 0) {
          alert('⚠️ 未在该 ZIP 压缩包内找到支持的音频文件（MP3 / WAV / M4A / AAC / OGG）。');
          if (badge) badge.textContent = oldBadgeText || '等待导入音频';
          return;
        }

        if (badge) {
          badge.textContent = `✅ 解压成功！共提取 ${extractedAudios.length} 个音频，正在导入...`;
        }

        return await origHandleFiles.call(this, finalFiles);
      } catch (err) {
        console.error('ZIP 解压失败:', err);
        alert('❌ 压缩包解压失败：' + (err.message || '文件可能已损坏或加密（暂不支持带密码的 ZIP）'));
        if (badge) badge.textContent = oldBadgeText || '等待导入音频';
      }
    };
  }

  // 3. 放宽 <input type="file"> 的可选文件格式，允许手机端直接选中 .zip
  function enableZipInFileInput() {
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput) {
      const currentAccept = fileInput.getAttribute('accept') || '';
      if (currentAccept && !currentAccept.includes('.zip')) {
        fileInput.setAttribute('accept', currentAccept + ',.zip,application/zip,application/x-zip-compressed');
      }
    }
  }

  // 4. 注入“网盘导入操作指引”提示条与图文弹窗（适配手机竖屏防折行）
  function injectCloudGuideUI() {
    if (document.getElementById('cloudGuideBar')) return;

    const anchor = document.getElementById('urlImportBox') || document.getElementById('dropZone');
    if (!anchor) return;

    const bar = document.createElement('div');
    bar.id = 'cloudGuideBar';
    bar.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: -8px;
      margin-bottom: 16px;
      padding: 10px 12px;
      border-radius: 12px;
      background: #f0fdf4;
      border: 1px dashed #86efac;
      color: #166534;
      font-size: 12px;
      line-height: 1.4;
    `;

    bar.innerHTML = `
      <span style="flex: 1; min-width: 0;">📦 支持直接导入 <b>.ZIP 压缩包</b> 自动批量解压</span>
      <button type="button" id="openCloudGuideBtn" style="
        background: #ffffff;
        color: #059669;
        border: 1px solid #a7f3d0;
        padding: 6px 10px;
        border-radius: 8px;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
      ">☁️ 网盘导入指引</button>
    `;

    anchor.parentNode.insertBefore(bar, anchor.nextSibling);

    const modal = document.createElement('div');
    modal.id = 'cloudGuideModal';
    modal.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(4px);
      z-index: 9999;
      align-items: center;
      justify-content: center;
      padding: 16px;
    `;

    modal.innerHTML = `
      <div style="background:#ffffff; color:#1e293b; width:100%; max-width:420px; border-radius:20px; padding:24px; box-shadow:0 20px 40px rgba(0,0,0,0.22); text-align:left; line-height:1.6;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;">
          <h3 style="font-size:17px; font-weight:700; margin:0; color:#0f172a;">☁️ 网盘英语资料导入 3 步指引</h3>
          <button type="button" id="closeCloudGuideTop" style="background:none; border:none; font-size:20px; color:#94a3b8; cursor:pointer;">✕</button>
        </div>

        <p style="font-size:12.5px; color:#64748b; margin-bottom:14px;">
          为保护您的隐私并实现<b>100% 离线秒开</b>，EchoFlow 不上传任何音频到服务器，按以下方法即可把网盘里的听力合集导入：
        </p>

        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px; margin-bottom:10px;">
          <div style="font-weight:700; font-size:13.5px; color:#059669; margin-bottom:4px;">📱 方法一：手机端（百度网盘 / 阿里云盘）</div>
          <ol style="margin:0; padding-left:18px; font-size:12.5px; color:#334155;">
            <li>在网盘 App 中选中音频或整个 <b>.zip 压缩包</b>，点击<b>「下载」</b>保存到手机本地。</li>
            <li>回到本页面，点击顶部<b>「选择导入英语音频文件」</b>。</li>
            <li>在系统文件管理中选中刚下载的音频或 <b>.zip</b>，网页会自动解压并永久保存在本地！</li>
          </ol>
        </div>

        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px; margin-bottom:16px;">
          <div style="font-weight:700; font-size:13.5px; color:#0284c7; margin-bottom:4px;">💻 方法二：电脑端批量拖拽（最高效）</div>
          <div style="font-size:12.5px; color:#334155;">
            在电脑网盘客户端下载整套真题文件夹或 <b>.zip 压缩包</b> 后，直接用鼠标<b>框选多个文件或压缩包拖入网页上传框</b>，一键自动切分所有单句。
          </div>
        </div>

        <button type="button" id="closeCloudGuideBottom" style="width:100%; padding:11px; border-radius:12px; border:none; background:#10b981; color:#ffffff; font-weight:700; font-size:14px; cursor:pointer;">我知道了，去导入</button>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('openCloudGuideBtn').onclick = () => {
      modal.style.display = 'flex';
    };
    const closeModal = () => {
      modal.style.display = 'none';
    };
    document.getElementById('closeCloudGuideTop').onclick = closeModal;
    document.getElementById('closeCloudGuideBottom').onclick = closeModal;
    modal.onclick = (e) => {
      if (e.target === modal) closeModal();
    };
  }

  function init() {
  enableZipInFileInput();
  injectCloudGuideUI();
  hookZipSupport();
  if (window.EchoI18n && typeof window.EchoI18n.applyDomTranslations === 'function') {
    window.EchoI18n.applyDomTranslations();
  }
}


  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
