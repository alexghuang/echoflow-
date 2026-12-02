/**
 * EchoFlow 零服务器本地一机一码授权模块 (license.js)
 * 当前配置：公开引流免费版（保留完整底层哈希加密算法，默认全功能解锁）
 */
(function () {
  // 🌟 总开关：true = 公开免费全功能版（引流模式）；false = 开启 2 首限制与激活码拦截
  const PUBLIC_FREE_MODE = true;

  const SECRET_SALT = 'ECHOFLOW_PRO_VIP_2026_KEY';
  const DEVICE_ID_KEY = 'echoflow_device_id';
  const LICENSE_KEY = 'echoflow_pro_license';
  const FREE_MAX_TRACKS = 2;
  
  // 1. 生成或获取当前设备的唯一设备码 (格式: EF-XXXXXX)
  function getDeviceId() {
    let devId = localStorage.getItem(DEVICE_ID_KEY);
    if (!devId) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      devId = 'EF-' + code;
      localStorage.setItem(DEVICE_ID_KEY, devId);
    }
    return devId;
  }

  // 2. 核心加密计算公式 (保留底层一机一码算法)
  function computeExpectedCode(deviceId) {
    const raw = deviceId.trim().toUpperCase() + '::' + SECRET_SALT;
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < raw.length; i++) {
      const c = raw.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (c + i * 17);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    const part1 = (h1 >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(-4);
    const part2 = (h2 >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(-4);
    return part1 + '-' + part2;
  }

  // 检查是否已激活专业版（公开免费模式下默认返回 true）
  function isProActivated() {
    if (PUBLIC_FREE_MODE) return true;
    const saved = localStorage.getItem(LICENSE_KEY);
    if (!saved) return false;
    return saved.trim().toUpperCase() === computeExpectedCode(getDeviceId());
  }

  // 3. 注入右上角状态徽章与说明弹窗


      function getCurrentLang() {
    if (window.EchoI18n && typeof window.EchoI18n.getLang === 'function') {
      return window.EchoI18n.getLang() === 'zh' ? 'zh' : 'en';
    }
    return 'en';
  }

  function renderLicenseModalContent() {
    const modal = document.getElementById('licenseModal');
    if (!modal) return;

    const isZh = getCurrentLang() === 'zh';
    const devId = getDeviceId();

    if (PUBLIC_FREE_MODE) {
      modal.innerHTML = isZh
        ? `
        <div style="background:#ffffff; color:#1e293b; width:100%; max-width:380px; border-radius:20px; padding:24px; box-shadow:0 20px 40px rgba(0,0,0,0.2); text-align:center;">
          <div style="font-size:32px; margin-bottom:8px;">🎉</div>
          <h3 style="font-size:18px; font-weight:700; margin-bottom:8px;">EchoFlow 公益免费全功能版</h3>
          <p style="font-size:13px; color:#64748b; margin-bottom:16px; line-height:1.6;">
            当前已为您默认解锁<b>无限音频导入、声波智能断句、离线永久存储</b>等全部专业功能！<br/>
            所有音频与文本 100% 留在您的设备本地处理，绝不上传服务器。
          </p>
          <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:12px; padding:10px; margin-bottom:16px; font-size:12px; color:#166534;">
            💡 <b>使用小贴士</b>：在手机 Safari 或 Chrome 浏览器点击「添加到主屏幕」，即可作为独立离线 App 使用。
          </div>
          <button type="button" onclick="closeLicenseModal()" style="width:100%; padding:11px; border-radius:12px; border:none; background:#10b981; color:#ffffff; font-weight:700; cursor:pointer;">继续跟读练习</button>
        </div>
      `
        : `
        <div style="background:#ffffff; color:#1e293b; width:100%; max-width:380px; border-radius:20px; padding:24px; box-shadow:0 20px 40px rgba(0,0,0,0.2); text-align:center;">
          <div style="font-size:32px; margin-bottom:8px;">🎉</div>
          <h3 style="font-size:18px; font-weight:700; margin-bottom:8px;">EchoFlow — Free Full Edition</h3>
          <p style="font-size:13px; color:#64748b; margin-bottom:16px; line-height:1.6;">
            All full features are unlocked by default: <b>unlimited audio imports, smart silence slicing, and offline local storage</b>.<br/>
            100% of your audio, text, and scans stay on your device—nothing is uploaded to any server.
          </p>
          <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:12px; padding:10px; margin-bottom:16px; font-size:12px; color:#166534;">
            💡 <b>Tip</b>: Tap "Add to Home Screen" in Safari or Chrome to use EchoFlow as a standalone offline app.
          </div>
          <button type="button" onclick="closeLicenseModal()" style="width:100%; padding:11px; border-radius:12px; border:none; background:#10b981; color:#ffffff; font-weight:700; cursor:pointer;">Continue Shadowing</button>
        </div>
      `;
    } else {
      modal.innerHTML = isZh
        ? `
        <div style="background:#ffffff; color:#1e293b; width:100%; max-width:380px; border-radius:20px; padding:24px; box-shadow:0 20px 40px rgba(0,0,0,0.2); text-align:center;">
          <div style="font-size:32px; margin-bottom:8px;">👑</div>
          <h3 style="font-size:18px; font-weight:700; margin-bottom:6px;">解锁 EchoFlow 永久专业版</h3>
          <p style="font-size:13px; color:#64748b; margin-bottom:16px; line-height:1.5;">
            免费版最多支持保存 <b>${FREE_MAX_TRACKS} 个</b>音频。<br/>激活永久版解锁无限导入、云端直链与全部高级功能！
          </p>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px; margin-bottom:14px;">
            <div style="font-size:11px; color:#64748b; margin-bottom:4px;">您的当前设备码</div>
            <div style="display:flex; align-items:center; justify-content:center; gap:8px;">
              <strong id="displayDevId" style="font-size:18px; letter-spacing:1px; color:#10b981;">${devId}</strong>
              <button type="button" onclick="copyDeviceId()" style="background:#ecfdf5; color:#059669; border:1px solid #a7f3d0; padding:3px 8px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;">复制</button>
            </div>
          </div>
          <input type="text" id="licenseInput" placeholder="请输入 8 位激活码 (如 ABCD-1234)"
            style="width:100%; padding:11px 12px; border:1px solid #cbd5e1; border-radius:12px; font-size:14px; text-align:center; text-transform:uppercase; letter-spacing:1px; margin-bottom:14px; outline:none;" />
          <div style="display:flex; gap:8px;">
            <button type="button" onclick="closeLicenseModal()" style="flex:1; padding:10px; border-radius:12px; border:1px solid #e2e8f0; background:#ffffff; color:#64748b; font-weight:600; cursor:pointer;">稍后再说</button>
            <button type="button" onclick="verifyAndActivate()" style="flex:2; padding:10px; border-radius:12px; border:none; background:#10b981; color:#ffffff; font-weight:700; cursor:pointer;">立即激活解锁</button>
          </div>
        </div>
      `
        : `
        <div style="background:#ffffff; color:#1e293b; width:100%; max-width:380px; border-radius:20px; padding:24px; box-shadow:0 20px 40px rgba(0,0,0,0.2); text-align:center;">
          <div style="font-size:32px; margin-bottom:8px;">👑</div>
          <h3 style="font-size:18px; font-weight:700; margin-bottom:6px;">Unlock EchoFlow Pro</h3>
          <p style="font-size:13px; color:#64748b; margin-bottom:16px; line-height:1.5;">
            Free mode saves up to <b>${FREE_MAX_TRACKS}</b> audio tracks.<br/>Activate Pro for unlimited imports and full features.
          </p>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px; margin-bottom:14px;">
            <div style="font-size:11px; color:#64748b; margin-bottom:4px;">Your Device ID</div>
            <div style="display:flex; align-items:center; justify-content:center; gap:8px;">
              <strong id="displayDevId" style="font-size:18px; letter-spacing:1px; color:#10b981;">${devId}</strong>
              <button type="button" onclick="copyDeviceId()" style="background:#ecfdf5; color:#059669; border:1px solid #a7f3d0; padding:3px 8px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;">Copy</button>
            </div>
          </div>
          <input type="text" id="licenseInput" placeholder="Enter 8-char key (e.g. ABCD-1234)"
            style="width:100%; padding:11px 12px; border:1px solid #cbd5e1; border-radius:12px; font-size:14px; text-align:center; text-transform:uppercase; letter-spacing:1px; margin-bottom:14px; outline:none;" />
          <div style="display:flex; gap:8px;">
            <button type="button" onclick="closeLicenseModal()" style="flex:1; padding:10px; border-radius:12px; border:1px solid #e2e8f0; background:#ffffff; color:#64748b; font-weight:600; cursor:pointer;">Later</button>
            <button type="button" onclick="verifyAndActivate()" style="flex:2; padding:10px; border-radius:12px; border:none; background:#10b981; color:#ffffff; font-weight:700; cursor:pointer;">Activate Now</button>
          </div>
        </div>
      `;
    }
  }

  // 3. 注入右上角状态徽章与说明弹窗
  function initLicenseUI() {
    const header = document.querySelector('header');
    if (header && !document.getElementById('proStatusBtn')) {
      const btn = document.createElement('button');
      btn.id = 'proStatusBtn';
      btn.type = 'button';
      btn.style.cssText = `
        border: none;
        padding: 5px 10px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        transition: 0.2s;
        white-space: nowrap;
        flex-shrink: 0;
      `;
      updateBadgeStyle(btn);
      btn.onclick = openLicenseModal;
      header.appendChild(btn);
    }

    if (!document.getElementById('licenseModal')) {
      const modal = document.createElement('div');
      modal.id = 'licenseModal';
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
      document.body.appendChild(modal);
    }

    renderLicenseModalContent();

    if (window.EchoI18n && typeof window.EchoI18n.applyDomTranslations === 'function') {
      window.EchoI18n.applyDomTranslations();
    }
  }

  function updateBadgeStyle(btn) {
    if (!btn) btn = document.getElementById('proStatusBtn');
    if (!btn) return;
    if (PUBLIC_FREE_MODE) {
      btn.textContent = '🎁 免费全功能版';
      btn.style.background = '#ecfdf5';
      btn.style.color = '#059669';
    } else if (isProActivated()) {
      btn.textContent = '👑 PRO 永久版';
      btn.style.background = '#fef3c7';
      btn.style.color = '#b45309';
    } else {
      btn.textContent = '🔓 升级永久版';
      btn.style.background = '#10b981';
      btn.style.color = '#ffffff';
    }
  }

  window.openLicenseModal = function () {
    renderLicenseModalContent();
    const modal = document.getElementById('licenseModal');
    if (modal) {
      modal.style.display = 'flex';
      const input = document.getElementById('licenseInput');
      if (input && isProActivated()) {
        input.value = localStorage.getItem(LICENSE_KEY) || '';
      }
    }
  };


  

  window.closeLicenseModal = function () {
    const modal = document.getElementById('licenseModal');
    if (modal) modal.style.display = 'none';
  };

  window.copyDeviceId = function () {
    const id = getDeviceId();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(id).then(() => alert('设备码已复制：' + id));
    } else {
      prompt('请长按复制您的设备码：', id);
    }
  };

  window.verifyAndActivate = function () {
    const inputEl = document.getElementById('licenseInput');
    if (!inputEl) return;
    const input = inputEl.value.trim().toUpperCase();
    const expected = computeExpectedCode(getDeviceId());
    if (input === expected) {
      localStorage.setItem(LICENSE_KEY, input);
      updateBadgeStyle();
      closeLicenseModal();
      alert('🎉 激活成功！已为您永久解锁 EchoFlow 全部专业功能！');
    } else {
      alert('❌ 激活码无效，请核对设备码与激活码是否输入正确。');
    }
  };

  // 4. 拦截超出免费额度的导入操作（免费模式下自动放行）
  function hookFileImportLimit() {
    if (PUBLIC_FREE_MODE) return;
    const origHandleFiles = window.handleFiles;
    if (typeof origHandleFiles === 'function') {
      window.handleFiles = async function (files) {
        if (!isProActivated() && typeof window.playlist !== 'undefined') {
          const currentCount = window.playlist.length;
          const incomingCount = files ? files.length : 0;
          if (currentCount >= FREE_MAX_TRACKS || (currentCount + incomingCount) > FREE_MAX_TRACKS) {
            openLicenseModal();
            return;
          }
        }
        return origHandleFiles.apply(this, arguments);
      };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initLicenseUI();
      setTimeout(hookFileImportLimit, 300);
    });
  } else {
    initLicenseUI();
    setTimeout(hookFileImportLimit, 300);
  }
})();
