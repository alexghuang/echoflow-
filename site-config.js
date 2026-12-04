/**
 * EchoFlow 站点与域名自适应配置
 * 适配 echoflow.alexghuang.com（海外/英文默认）与 echoflow.xingzheji.com（中文默认）
 */
(function () {
  var host = ((window.location && window.location.hostname) || '').toLowerCase();
  var isXingzhe = host.indexOf('xingzheji.com') !== -1;

  // 配置区：按需填入你的收款码图片路径或赞助链接
  var CONFIG = {
    isXingzhe: isXingzhe,
    defaultLang: isXingzhe ? 'zh' : 'en',
    canonicalUrl: isXingzhe
      ? 'https://echoflow.xingzheji.com/'
      : 'https://echoflow.alexghuang.com/',
    homeUrl: isXingzhe
      ? 'https://xingzheji.com/'
      : 'https://alexghuang.com/',
    homeLabelZh: '返回行者记主站',
    homeLabelEn: 'Back to alexghuang.com',
    // 中文赞赏：填图片路径（如 './images/tip-qr.png'）或爱发电链接
    wechatQrSrc: '',
    alipayQrSrc: '',
    afdianUrl: '',
    // 英文赞赏：填好 Buy Me a Coffee / Ko-fi 链接后自动显示；留空则自动隐藏
    buyMeCoffeeUrl: ''
  };

  // 1. 动态写入 canonical 与 og:url
  function syncSeoTags() {
    var canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', CONFIG.canonicalUrl);

    var ogUrlEl = document.querySelector('meta[property="og:url"]');
    if (ogUrlEl) {
      ogUrlEl.setAttribute('content', CONFIG.canonicalUrl);
    }
  }

  // 2. 同步页脚“回主站链接”与“赞赏按钮”
  function renderFooterActions() {
    var homeLink = document.getElementById('footerHomeLink');
    var tipBtn = document.getElementById('footerTipBtn');
    
        var lang =
      (window.EchoI18n && typeof window.EchoI18n.getLang === 'function'
        ? window.EchoI18n.getLang()
        : '') || CONFIG.defaultLang;

    var isZh = lang === 'zh';

        if (homeLink) {
      var zhHome = ['https:/', ['xingzheji', 'com'].join('.'), ''].join('/');
      var enHome = ['https:/', ['alexghuang', 'com'].join('.'), ''].join('/');
      homeLink.href = isZh ? zhHome : enHome;
      homeLink.textContent = isZh ? CONFIG.homeLabelZh : CONFIG.homeLabelEn;
    }


    if (tipBtn) {
      if (isZh) {
        tipBtn.style.display = 'inline-flex';
        tipBtn.textContent = '🍵 请我喝杯茶';
        tipBtn.onclick = openZhTipModal;
      } else if (CONFIG.buyMeCoffeeUrl) {
        tipBtn.style.display = 'inline-flex';
        tipBtn.textContent = '☕ Buy me a coffee';
        tipBtn.onclick = function () {
          window.open(CONFIG.buyMeCoffeeUrl, '_blank', 'noopener');
        };
      } else {
        tipBtn.style.display = 'none';
        tipBtn.onclick = null;
      }
    }
  }

  // 3. 中文赞赏弹窗（纯前端、零后端）
  function openZhTipModal() {
    var modal = document.getElementById('zhTipModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'zhTipModal';
      modal.className = 'modal-mask';
      modal.innerHTML =
        '<div class="modal-box" style="max-width:380px;">' +
          '<div class="modal-title">🍵 请我喝杯茶</div>' +
          '<div class="modal-desc">所有核心功能完全免费且本地运行，感谢你的支持与鼓励！</div>' +
          '<div id="zhTipBody" style="display:grid;grid-template-columns:1fr;gap:10px;margin-bottom:14px;"></div>' +
          '<div class="modal-actions">' +
            '<button type="button" class="btn-main" id="closeZhTipBtn">关闭</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);

      document.getElementById('closeZhTipBtn').onclick = function () {
        modal.classList.remove('show');
      };
      modal.addEventListener('click', function (e) {
        if (e.target === modal) modal.classList.remove('show');
      });
    }

    var bodyEl = document.getElementById('zhTipBody');
    var cards = [];
    if (CONFIG.wechatQrSrc) {
      cards.push(
        '<div style="background:var(--control-bg);border:1px solid var(--border);border-radius:12px;padding:10px;">' +
          '<div style="font-size:12px;font-weight:700;margin-bottom:6px;">微信赞赏 / 收款</div>' +
          '<img src="' + CONFIG.wechatQrSrc + '" alt="微信收款码" style="width:100%;max-height:160px;object-fit:contain;border-radius:8px;">' +
        '</div>'
      );
    }
    if (CONFIG.alipayQrSrc) {
      cards.push(
        '<div style="background:var(--control-bg);border:1px solid var(--border);border-radius:12px;padding:10px;">' +
          '<div style="font-size:12px;font-weight:700;margin-bottom:6px;">支付宝</div>' +
          '<img src="' + CONFIG.alipayQrSrc + '" alt="支付宝收款码" style="width:100%;max-height:160px;object-fit:contain;border-radius:8px;">' +
        '</div>'
      );
    }

    if (cards.length > 0) {
      bodyEl.style.gridTemplateColumns = cards.length === 1 ? '1fr' : '1fr 1fr';
      bodyEl.innerHTML = cards.join('');
    } else if (CONFIG.afdianUrl) {
      bodyEl.style.gridTemplateColumns = '1fr';
      bodyEl.innerHTML =
        '<p style="font-size:12.5px;color:var(--text-sub);margin-bottom:6px;">点击下方前往支持页面：</p>' +
        '<a class="btn-main" style="display:inline-block;text-decoration:none;" href="' + CONFIG.afdianUrl + '" target="_blank" rel="noopener">前往支持页 ↗</a>';
    } else {
      bodyEl.style.gridTemplateColumns = '1fr';
      bodyEl.innerHTML =
        '<p style="font-size:12.5px;color:var(--text-sub);">赞赏二维码正在整理中，欢迎先尽情使用全部功能！</p>';
    }

    modal.classList.add('show');
  }

  window.EchoSiteConfig = CONFIG;
  window.syncEchoFlowFooter = renderFooterActions;

  syncSeoTags();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderFooterActions);
  } else {
    renderFooterActions();
  }
})();
