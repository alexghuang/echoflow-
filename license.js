/**
 * EchoFlow 零后端免费全功能 + 精选语料包兑换中心 (license.js)
 * 版本：V2.3.2 商业化探索版
 * 规范：暖燕麦/深暖炭 + 鼠尾草绿 + 陶土暖杏 | 纯前端零后端离线架构
 */
(function () {
  const UNLOCKED_PACKS_KEY = 'echoflow_unlocked_packs_v1';
  const SECRET_SALT = 'ECHOFLOW_PACK_2026_STUDIO';

  // 已上架及规划中的垂直语料训练包配置表
  const PACK_CATALOG = [
    {
      id: 'KAOYAN_01',
      prefix: 'KY',
      zhName: '27考研复试英语口语救命包（高频核心句）',
      enName: 'Postgraduate Interview English Pack (Core)',
      tagZh: '热门备考',
      tagEn: 'Hot'
    },
    {
      id: 'TEF_FR_01',
      prefix: 'FR',
      zhName: '加拿大移民法语 TEF/TCF B2 冲刺全套包',
      enName: 'TEF/TCF Canada French B2 Sprint Pack',
      tagZh: '高分推荐',
      tagEn: 'Pro Pack'
    },
    {
      id: 'IELTS_01',
      prefix: 'IE',
      zhName: '雅思口语 Part 2 & 3 季度高频跟读训练包',
      enName: 'IELTS Speaking Part 2 & 3 Shadowing Pack',
      tagZh: '季度更新',
      tagEn: 'Updated'
    }
  ];

  // 1. 通用批次卡密校验算法（格式：PREFIX-XXXX-XXXX，例如 KY-8A9B-3C4D 或通用体验码 EF-FREE-2026）
  // 优势：不绑定容易丢失的浏览器 localStorage 设备码，支持正版买家手机+电脑双端自由兑换
  function validatePackCode(rawCode) {
    if (!rawCode) return null;
    const code = rawCode.trim().toUpperCase();

    // 内置通用全体验码（可用于亲友内测或首批引流礼包）
    if (code === 'EF-VIP-2026' || code === 'ECHO-FREE-ALL') {
      return {
        id: 'ALL_ACCESS_2026',
        zhName: 'EchoFlow 首批种子用户全系列语料包通行证',
        enName: 'EchoFlow Seed Supporter All-Access Pass'
      };
    }

    const parts = code.split('-');
    if (parts.length !== 3) return null;
    const [prefix, body, check] = parts;
    if (body.length !== 4 || check.length !== 4) return null;

    const matchedPack = PACK_CATALOG.find(p => p.prefix === prefix);
    if (!matchedPack) return null;

    // 轻量哈希校验码验证
    const seed = prefix + ':' + body + ':' + SECRET_SALT;
    let hash = 0x811c9dc5;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    const expectedCheck = (hash >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(-4);
    if (check === expectedCheck) {
      return matchedPack;
    }
    return null;
  }

  function getUnlockedPacks() {
    try {
      const raw = localStorage.getItem(UNLOCKED_PACKS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveUnlockedPack(pack) {
    const list = getUnlockedPacks();
    if (!list.some(item => item.id === pack.id)) {
      list.push({
        id: pack.id,
        zhName: pack.zhName,
        enName: pack.enName,
        activatedAt: new Date().toISOString().slice(0, 10)
      });
      localStorage.setItem(UNLOCKED_PACKS_KEY, JSON.stringify(list));
    }
  }

  function getCurrentLang() {
    if (window.EchoI18n && typeof window.EchoI18n.getLang === 'function') {
      return window.EchoI18n.getLang() === 'zh' ? 'zh' : 'en';
    }
    const htmlLang = document.documentElement.lang || '';
    return htmlLang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  }

  function isDarkMode() {
    return (
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      document.body.classList.contains('dark-theme') ||
      document.body.classList.contains('dark')
    );
  }

  // 2. 渲染符合 V2.3.2 中性自然极简规范的弹窗内容
  function renderLicenseModalContent() {
    const modal = document.getElementById('licenseModal');
    if (!modal) return;

    const isZh = getCurrentLang() === 'zh';
    const dark = isDarkMode();
    const unlockedList = getUnlockedPacks();

    // 严格遵循 V2.3.2 色彩规范
    const bgCard = dark ? '#191817' : '#FAF8F5';
    const bgSub = dark ? '#242220' : '#F2EFE9';
    const textMain = dark ? '#ECE8E1' : '#2C2A27';
    const textMuted = dark ? '#9E988F' : '#6E6961';
    const borderCol = dark ? '#36332F' : '#E2DDD4';
    const sageGreen = '#5B7A68';
    const warmApricot = '#C87D55';

    const unlockedHtml = unlockedList.length > 0
      ? unlockedList.map(p => `
          <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 10px; background:${bgSub}; border:1px solid ${borderCol}; border-radius:6px; margin-bottom:6px; font-size:12px;">
            <span style="color:${textMain}; font-weight:600; text-align:left;">✅ ${isZh ? p.zhName : p.enName}</span>
            <span style="color:${sageGreen}; font-size:11px; flex-shrink:0; margin-left:8px;">${isZh ? '已激活' : 'Active'}</span>
          </div>
        `).join('')
      : `<div style="font-size:12px; color:${textMuted}; padding:6px 0;">
          ${isZh ? '暂未兑换专属扩展语料包（基础本地导入功能已永久免费开放）' : 'No extra packs redeemed yet (Local audio import is permanently free).'}
        </div>`;

    modal.innerHTML = `
      <div style="background:${bgCard}; color:${textMain}; border:1px solid ${borderCol}; width:100%; max-width:410px; border-radius:14px; padding:22px; box-shadow:0 12px 32px rgba(0,0,0,0.18); text-align:left; font-family:inherit;">
        
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="display:inline-block; padding:3px 8px; border-radius:6px; background:${sageGreen}; color:#FAF8F5; font-size:11px; font-weight:700; letter-spacing:0.5px;">
              ${isZh ? '免费全功能练功房' : 'FREE STUDIO'}
            </span>
            <h3 style="font-size:16px; font-weight:700; margin:0; color:${textMain};">
              ${isZh ? '语料库与扩展兑换' : 'Audio Packs & Redeem'}
            </h3>
          </div>
          <button type="button" onclick="closeLicenseModal()" aria-label="Close" style="background:transparent; border:none; color:${textMuted}; font-size:18px; cursor:pointer; padding:2px 6px; line-height:1;">✕</button>
        </div>

        <p style="font-size:12.5px; color:${textMuted}; margin:0 0 14px 0; line-height:1.6;">
          ${isZh
            ? 'EchoFlow 核心声波断句、无限音频导入与离线存储<b>永久免费且无广告</b>。所有数据 100% 留在您的设备本地。'
            : 'Core silence slicing, unlimited local imports, and offline storage are <b>100% free & ad-free</b>. Everything stays on your device.'}
        </p>

        <div style="background:${bgSub}; border:1px solid ${borderCol}; border-radius:10px; padding:12px; margin-bottom:14px;">
          <div style="font-size:12px; font-weight:700; color:${warmApricot}; margin-bottom:6px;">
            📚 ${isZh ? '精校 1.2s 停顿语料训练包（可选扩展）' : 'Calibrated 1.2s Shadowing Packs (Optional)'}
          </div>
          <div style="font-size:12px; color:${textMuted}; line-height:1.55;">
            ${isZh
              ? '已获取小红书 / 面包多 / Gumroad 专属语料包？输入附带的兑换码即可记录正版权益并解锁后续更新指引：'
              : 'Got a calibrated shadowing pack from Gumroad / Xiaohongshu? Enter your pack code below:'}
          </div>
          <div style="display:flex; gap:8px; margin-top:10px;">
            <input type="text" id="licenseInput" placeholder="${isZh ? '输入兑换码 (如 KY-XXXX-XXXX)' : 'Enter code (e.g. KY-XXXX-XXXX)'}"
              style="flex:1; min-width:0; padding:9px 10px; border:1px solid ${borderCol}; background:${bgCard}; color:${textMain}; border-radius:10px; font-size:13px; text-transform:uppercase; letter-spacing:0.5px; outline:none;" />
            <button type="button" onclick="verifyAndActivate()" style="padding:9px 14px; border-radius:10px; border:none; background:${sageGreen}; color:#FAF8F5; font-size:13px; font-weight:600; cursor:pointer; white-space:nowrap;">
              ${isZh ? '兑换' : 'Redeem'}
            </button>
          </div>
        </div>

        <div style="margin-bottom:16px;">
          <div style="font-size:11.5px; font-weight:600; color:${textMuted}; margin-bottom:6px;">
            ${isZh ? '当前设备已激活训练包：' : 'Activated Packs on This Device:'}
          </div>
          ${unlockedHtml}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; padding-top:12px; border-top:1px solid ${borderCol};">
          <span style="font-size:11.5px; color:${textMuted};">
            ${isZh ? '💡 支持添加到手机主屏幕离线使用' : '💡 Add to Home Screen for offline use'}
          </span>
          <button type="button" onclick="closeLicenseModal()" style="padding:7px 14px; border-radius:10px; border:1px solid ${borderCol}; background:${bgSub}; color:${textMain}; font-size:12.5px; font-weight:600; cursor:pointer;">
            ${isZh ? '返回练习' : 'Back'}
          </button>
        </div>

      </div>
    `;
  }

  // 3. 注入右上角克制自然风状态徽章
  function initLicenseUI() {
    const header = document.querySelector('header');
    if (header && !document.getElementById('proStatusBtn')) {
      const btn = document.createElement('button');
      btn.id = 'proStatusBtn';
      btn.type = 'button';
      btn.style.cssText = `
        border: 1px solid #5B7A68;
        background: transparent;
        color: #5B7A68;
        padding: 4px 10px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: opacity 0.2s;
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
        background: rgba(25, 24, 23, 0.55);
        backdrop-filter: blur(3px);
        z-index: 9999;
        align-items: center;
        justify-content: center;
        padding: 16px;
      `;
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeLicenseModal();
      });
      document.body.appendChild(modal);
    }

    renderLicenseModalContent();
  }

  function updateBadgeStyle(btn) {
    if (!btn) btn = document.getElementById('proStatusBtn');
    if (!btn) return;
    const isZh = getCurrentLang() === 'zh';
    const unlockedCount = getUnlockedPacks().length;

    if (unlockedCount > 0) {
      btn.textContent = isZh ? `📚 语料库 (${unlockedCount})` : `📚 Packs (${unlockedCount})`;
      btn.style.background = '#5B7A68';
      btn.style.color = '#FAF8F5';
      btn.style.borderColor = '#5B7A68';
    } else {
      btn.textContent = isZh ? '📚 精选语料包' : '📚 Audio Packs';
      btn.style.background = 'transparent';
      btn.style.color = '#5B7A68';
      btn.style.borderColor = '#5B7A68';
    }
  }

  window.openLicenseModal = function () {
    renderLicenseModalContent();
    const modal = document.getElementById('licenseModal');
    if (modal) {
      modal.style.display = 'flex';
    }
  };

  window.closeLicenseModal = function () {
    const modal = document.getElementById('licenseModal');
    if (modal) modal.style.display = 'none';
  };

  window.verifyAndActivate = function () {
    const inputEl = document.getElementById('licenseInput');
    if (!inputEl) return;
    const isZh = getCurrentLang() === 'zh';
    const matched = validatePackCode(inputEl.value);

    if (matched) {
      saveUnlockedPack(matched);
      updateBadgeStyle();
      renderLicenseModalContent();
      alert(
        isZh
          ? `🎉 兑换成功！已激活【${matched.zhName}】正版权益。`
          : `🎉 Success! Activated [${matched.enName}].`
      );
    } else {
      alert(
        isZh
          ? '❌ 兑换码格式有误或未识别，请核对后重新输入（支持字母与短横线）。'
          : '❌ Invalid pack code. Please check and try again.'
      );
    }
  };

  // 暴露给外部按需调用（例如顶部语言切换时同步刷新徽章）
  window.EchoLicense = {
    refreshUI: function () {
      updateBadgeStyle();
      const modal = document.getElementById('licenseModal');
      if (modal && modal.style.display === 'flex') {
        renderLicenseModalContent();
      }
    },
    getUnlockedPacks: getUnlockedPacks
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLicenseUI);
  } else {
    initLicenseUI();
  }
})();
