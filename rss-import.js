/**
 * EchoFlow Podcast & RSS Importer (rss-import.js)
 * 严格遵循单项目三铁律：
 * 1. 域名死锁区域配置（默认预置源、代理接口、白名单策略）
 * 2. 语言切换仅更新 UI 文案，绝不清空当前 RSS 列表或篡改预置源
 * 3. localStorage 存储 Key 带有域名标识 (_cn / _en)，双站互不串扰
 */

// 强制线上 HTTP 自动跳转 HTTPS，防止 iOS/移动端内核拦截跨域代理请求
(function () {
  var h = window.location.hostname;
  if (window.location.protocol === 'http:' && h && h !== 'localhost' && h !== '127.0.0.1' && h.indexOf('192.168.') !== 0) {
    window.location.replace('https:' + window.location.href.substring(5));
  }
})();

(function () {
  var DOMAIN_CN_MAIN = ['xingzheji', 'com'].join('.');
  var DOMAIN_EN_MAIN = ['alexghuang', 'com'].join('.');
  var PROXY_CN = 'https://' + ['rss', 'xingzheji', 'com'].join('.') + '/?url=';
  var PROXY_EN = 'https://' + ['rss', 'alexghuang', 'com'].join('.') + '/?url=';

  var MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15MB 硬上限
  var MAX_TEXT_CHARS = 5000;              // 短图文上限 5,000 字符
  var PAGE_SIZE = 10;                     // 首屏展示 10 条
  var MAX_ITEMS = 50;                     // 单源最多加载 50 条
  var FETCH_TIMEOUT_MS = 35000;           // 35 秒超时保护

  
  
  // 铁律 1：区域配置只看域名（优先读取 site-config.js 的判定结果）
  function isChinaZone() {
    if (window.EchoSiteConfig && typeof window.EchoSiteConfig.isXingzhe === 'boolean') {
      return window.EchoSiteConfig.isXingzhe;
    }
    var host = (window.location && window.location.hostname) ? window.location.hostname.toLowerCase() : '';
    return host.indexOf(DOMAIN_CN_MAIN) !== -1;
  }

  // 铁律 3：存储 Key 带上域名标识 (_cn / _en)，双站互不串扰
  function getSiteSuffix() {
    return isChinaZone() ? 'cn' : 'en';
  }

  function getSavedFeedsKey() {
    return 'echoflow_rss_saved_feeds_' + getSiteSuffix() + '_v1';
  }

  function getImportedItemsKey() {
    return 'echoflow_rss_imported_' + getSiteSuffix() + '_v1';
  }

  // 铁律 2：UI 文字语言完全跟随全局 i18n 状态
  function isUiZh() {
    var lang = (window.EchoI18n && typeof window.EchoI18n.getLang === 'function')
      ? window.EchoI18n.getLang()
      : (document.documentElement.lang || 'en');
    return String(lang).toLowerCase().indexOf('zh') === 0;
  }

  function getProxyBase() {
    return isChinaZone() ? PROXY_CN : PROXY_EN;
  }

  var FEEDS_POOL = {
    
      bbcRealEasy: {
      id: 'bbcRealEasy',
      title: 'BBC Real Easy English',
      tagZh: '日常慢速 · 3-5分钟音频',
      tagEn: '3-5 Min · Easy Conversation',
      url: 'https://' + ['podcasts', 'files', 'bbci', 'co', 'uk'].join('.') + '/p0hsrwv5.rss'
    },

    bbc6min: {
      id: 'bbc6min',
      title: 'BBC 6 Minute English',
      tagZh: '英式科普 · 6分钟音频',
      tagEn: '6 Min · Audio Podcast',
      url: 'https://' + ['podcasts', 'files', 'bbci', 'co', 'uk'].join('.') + '/p02pc9tn.rss'
    },
    bbcIdiom: {
      id: 'bbcIdiom',
      title: 'BBC The English We Speak',
      tagZh: '地道习语 · 3分钟音频',
      tagEn: '3 Min · Idioms Audio',
      url: 'https://' + ['podcasts', 'files', 'bbci', 'co', 'uk'].join('.') + '/p02pc9zn.rss'
    },
    bbcGrammar: {
      id: 'bbcGrammar',
      title: 'BBC 6 Minute Grammar',
      tagZh: '实用语法 · 6分钟音频',
      tagEn: '6 Min · Grammar Audio',
      url: 'https://' + ['podcasts', 'files', 'bbci', 'co', 'uk'].join('.') + '/p02pc9wq.rss'
    },
    bbcNewsround: {
      id: 'bbcNewsround',
      title: 'BBC Newsround',
      tagZh: '趣味新闻 · 短图文TTS',
      tagEn: 'Short Text · Youth News',
      url: 'https://' + ['feeds', 'bbci', 'co', 'uk'].join('.') + '/newsround/rss.xml'
    },
    voaLearning: {
      id: 'voaLearning',
      title: 'VOA Learning English',
      tagZh: '慢速美音 · 音频播客',
      tagEn: 'Slow US English · Audio',
      url: 'https://' + ['learningenglish', 'voanews', 'com'].join('.') + '/podcast/?count=20&zoneId=1689'
    },
    earthSky: {
      id: 'earthSky',
      title: 'EarthSky',
      tagZh: '自然天文 · 短科普TTS',
      tagEn: 'Short Text · Nature & Space',
      url: 'https://' + ['earthsky', 'org'].join('.') + '/feed/'
    },
    nprIndicator: {
      id: 'nprIndicator',
      title: 'NPR The Indicator',
      tagZh: '商业经济 · 8分钟音频',
      tagEn: '8 Min · Business Audio',
      url: 'https://' + ['feeds', 'npr', 'org'].join('.') + '/510325/podcast.xml'
    },
    nprShortWave: {
      id: 'nprShortWave',
      title: 'NPR Short Wave',
      tagZh: '趣味科学 · 8分钟音频',
      tagEn: '8 Min · Science Audio',
      url: 'https://' + ['feeds', 'npr', 'org'].join('.') + '/510351/podcast.xml'
    },
    scienceNews: {
      id: 'scienceNews',
      title: 'Science News Explores',
      tagZh: '青少年科学 · 短图文TTS',
      tagEn: 'Short Text · Science',
      url: 'https://' + ['www', 'snexplores', 'org'].join('.') + '/feed'
    },
    nasaNews: {
      id: 'nasaNews',
      title: 'NASA Breaking News',
      tagZh: '太空探索 · 短新闻TTS',
      tagEn: 'Short Text · Space',
      url: 'https://' + ['www', 'nasa', 'gov'].join('.') + '/news-release/feed/'
    },
    bbcMain: {
      id: 'bbcMain',
      title: 'BBC Learning English',
      tagZh: '官方综合学习源',
      tagEn: 'Main Learning Feed',
      url: 'https://' + ['feeds', 'bbci', 'co', 'uk'].join('.') + '/learningenglish/english/rss'
    },
    nprLifeKit: {
      id: 'nprLifeKit',
      title: 'NPR Life Kit',
      tagZh: '生活效率指南 · 音频',
      tagEn: 'Life Tips · Audio',
      url: 'https://' + ['feeds', 'npr', 'org'].join('.') + '/510338/podcast.xml'
    },
    hbrFeed: {
      id: 'hbrFeed',
      title: 'Harvard Business Review',
      tagZh: '商业管理短评 · 短图文',
      tagEn: 'Short Text · Business',
      url: 'https://' + ['feeds', 'harvardbusiness', 'org'].join('.') + '/harvardbusiness/'
    },
    zenHabits: {
      id: 'zenHabits',
      title: 'Zen Habits',
      tagZh: '极简自律短文 · TTS',
      tagEn: 'Short Text · Mindfulness',
      url: 'https://' + ['zenhabits', 'net'].join('.') + '/feed/'
    },
    hackerNews: {
      id: 'hackerNews',
      title: 'Hacker News Frontpage',
      tagZh: '全球极客热门简讯',
      tagEn: 'Short Text · Tech',
      url: 'https://' + ['hnrss', 'org'].join('.') + '/frontpage'
    },
    techCrunch: {
      id: 'techCrunch',
      title: 'TechCrunch',
      tagZh: '互联网与 AI 快讯',
      tagEn: 'Short Text · AI & Tech',
      url: 'https://' + ['techcrunch', 'com'].join('.') + '/feed/'
    }
  };

      var CN_PRESETS = [
    FEEDS_POOL.bbcRealEasy,
    FEEDS_POOL.bbc6min,
    FEEDS_POOL.bbcIdiom,
    FEEDS_POOL.bbcGrammar,
    FEEDS_POOL.earthSky,
    FEEDS_POOL.scienceNews
  ];

  var EN_PRESETS = [
    FEEDS_POOL.bbcRealEasy,
    FEEDS_POOL.bbc6min,
    FEEDS_POOL.bbcIdiom,
    FEEDS_POOL.bbcNewsround,
    FEEDS_POOL.nprIndicator,
    FEEDS_POOL.earthSky
  ];



  var CN_ALLOWED_DOMAINS = [
    ['bbci', 'co', 'uk'].join('.'),
    ['earthsky', 'org'].join('.'),
    ['snexplores', 'org'].join('.'),
    ['nasa', 'gov'].join('.'),
    ['zenhabits', 'net'].join('.')
  ];

  var currentChannelTitle = '';
  var allParsedEpisodes = [];
  var visibleEpisodeCount = PAGE_SIZE;
  var isFetchingFeed = false;
  var activeEpisodeId = '';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function sanitizeFilename(name) {
    return String(name || 'Podcast_Episode')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 64);
  }

  function cleanRssHtmlToText(rawHtml) {
    if (!rawHtml) return '';
    try {
      var doc = new DOMParser().parseFromString(String(rawHtml), 'text/html');
      var badTags = doc.querySelectorAll('script, style, iframe, object, embed, img, figure, noscript, nav, header, footer');
      for (var i = 0; i < badTags.length; i++) {
        badTags[i].remove();
      }
      var text = (doc.body && doc.body.textContent) ? doc.body.textContent : '';
      text = text
        .replace(/https?:\/\/\S+/gi, '')
        .replace(/The post .*? appeared first on .*?\./gi, '')
        .replace(/Read more\.{0,3}$/gi, '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      if (text.length > MAX_TEXT_CHARS) {
        var sliced = text.slice(0, MAX_TEXT_CHARS);
        var lastDot = Math.max(sliced.lastIndexOf('.'), sliced.lastIndexOf('!'), sliced.lastIndexOf('?'));
        text = lastDot > MAX_TEXT_CHARS * 0.6 ? sliced.slice(0, lastDot + 1) : sliced;
      }
      return text;
    } catch (e) {
      return String(rawHtml).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_CHARS);
    }
  }

  function formatPubDate(rawDate) {
    if (!rawDate) return '';
    var d = new Date(rawDate);
    if (isNaN(d.getTime())) return String(rawDate).slice(0, 16);
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  function getSavedFeeds() {
    try {
      var raw = localStorage.getItem(getSavedFeedsKey());
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveCustomFeed(title, url) {
    if (!url) return;
    var isPreset = Object.keys(FEEDS_POOL).some(function (k) { return FEEDS_POOL[k].url === url; });
    if (isPreset) return;
    var list = getSavedFeeds().filter(function (item) { return item.url !== url; });
    list.unshift({ title: title || 'Custom RSS', url: url });
    if (list.length > 8) list = list.slice(0, 8);
    try {
      localStorage.setItem(getSavedFeedsKey(), JSON.stringify(list));
    } catch (e) {}
    renderSavedFeedsBar();
  }

  function removeSavedFeed(url) {
    var list = getSavedFeeds().filter(function (item) { return item.url !== url; });
    try {
      localStorage.setItem(getSavedFeedsKey(), JSON.stringify(list));
    } catch (e) {}
    renderSavedFeedsBar();
  }

  function getImportedSet() {
    try {
      var raw = localStorage.getItem(getImportedItemsKey());
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function markEpisodeImported(epKey) {
    if (!epKey) return;
    var arr = getImportedSet().filter(function (k) { return k !== epKey; });
    arr.unshift(epKey);
    if (arr.length > 100) arr = arr.slice(0, 100);
    try {
      localStorage.setItem(getImportedItemsKey(), JSON.stringify(arr));
    } catch (e) {}
  }

  function showStatus(msg, isError, syncTopBadge) {
    var banner = document.getElementById('rssStatusBanner');
    if (banner) {
      if (!msg) {
        banner.style.display = 'none';
      } else {
        banner.style.display = 'block';
        banner.textContent = msg;
        banner.style.background = isError ? 'var(--danger-bg)' : 'var(--primary-light)';
        banner.style.color = isError ? 'var(--danger)' : 'var(--primary)';
        banner.style.border = isError ? '1px solid var(--danger-border)' : '1px solid rgba(91, 122, 104, 0.3)';
      }
    }
    if (syncTopBadge && msg) {
      var badge = document.getElementById('statusBadge');
      if (badge) badge.textContent = msg;
    }
  }

  function validateFeedUrl(rawUrl) {
    var zh = isUiZh();
    var cn = isChinaZone();
    var trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      return { ok: false, msg: zh ? '请先粘贴有效的 HTTPS 播客或 RSS 链接。' : 'Please paste a valid HTTPS RSS feed URL.' };
    }
    if (/^http:\/\//i.test(trimmed)) {
      trimmed = trimmed.replace(/^http:\/\//i, 'https://');
    }
    if (!/^https:\/\//i.test(trimmed)) {
      return { ok: false, msg: zh ? '仅支持安全加密的 https:// 开头链接。' : 'Only secure https:// URLs are supported.' };
    }
    var parsed;
    try {
      parsed = new URL(trimmed);
    } catch (e) {
      return { ok: false, msg: zh ? '链接格式不正确，请检查是否完整。' : 'Invalid URL format.' };
    }

    if (cn) {
      var host = parsed.hostname.toLowerCase();
      var allowed = CN_ALLOWED_DOMAINS.some(function (d) {
        return host === d || host.endsWith('.' + d);
      });
      if (!allowed) {
        return {
          ok: false,
          msg: zh
            ? '当前仅支持已收录的安全外语学习与科普源；其他内容您可直接复制文本或拍照导入跟读。'
            : 'Only verified language-learning feeds are supported on this site. You can paste text or scan photos directly.'
        };
      }
    }
    return { ok: true, url: trimmed };
  }

  async function fetchWithTimeout(url, timeoutMs) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs || FETCH_TIMEOUT_MS);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  function extractAudioUrlFromItem(node) {
    var enclosures = node.querySelectorAll('enclosure');
    for (var i = 0; i < enclosures.length; i++) {
      var u = enclosures[i].getAttribute('url') || '';
      var t = enclosures[i].getAttribute('type') || '';
      if (u && (t.indexOf('audio') !== -1 || /\.(mp3|m4a|wav|ogg|aac)(\?|$)/i.test(u))) {
        return u;
      }
    }
    var mediaContents = node.getElementsByTagName('media:content');
    for (var j = 0; j < mediaContents.length; j++) {
      var mu = mediaContents[j].getAttribute('url') || '';
      var mt = mediaContents[j].getAttribute('type') || '';
      var mm = mediaContents[j].getAttribute('medium') || '';
      if (mu && (mm === 'audio' || mt.indexOf('audio') !== -1 || /\.(mp3|m4a|wav|ogg|aac)(\?|$)/i.test(mu))) {
        return mu;
      }
    }
    var linkEnc = node.querySelector('link[rel="enclosure"]');
    if (linkEnc && linkEnc.getAttribute('href')) {
      return linkEnc.getAttribute('href');
    }
    return '';
  }

  async function loadRssFeed(rawUrl, presetTitle) {
    if (isFetchingFeed) return;
    var zh = isUiZh();
    var check = validateFeedUrl(rawUrl);
    if (!check.ok) {
      showStatus(check.msg, true, false);
      return;
    }

    var inputEl = document.getElementById('rssCustomUrlInput');
    if (inputEl) inputEl.value = check.url;

    isFetchingFeed = true;
    var fetchBtn = document.getElementById('rssFetchBtn');
    if (fetchBtn) fetchBtn.disabled = true;
    showStatus(zh ? '⏳ 正在解析节目列表...' : '⏳ Fetching & parsing feed...', false, false);

    try {
      var proxyUrl = getProxyBase() + encodeURIComponent(check.url);
      var res = await fetchWithTimeout(proxyUrl, FETCH_TIMEOUT_MS);
      if (!res.ok) throw new Error('HTTP ' + res.status);

      var xmlText = await res.text();
      var xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
      if (xmlDoc.querySelector('parsererror')) {
        throw new Error('XML Parse Error');
      }

      var chTitleNode = xmlDoc.querySelector('channel > title, feed > title');
      currentChannelTitle = presetTitle || (chTitleNode ? chTitleNode.textContent.trim() : 'Podcast');

      var itemNodes = Array.from(xmlDoc.querySelectorAll('item, entry')).slice(0, MAX_ITEMS);
      if (itemNodes.length === 0) {
        throw new Error('No episodes found');
      }

      allParsedEpisodes = itemNodes.map(function (node, idx) {
        var titleNode = node.querySelector('title');
        var title = titleNode ? titleNode.textContent.trim() : ('Episode ' + (idx + 1));

        var pubNode = node.querySelector('pubDate, published, updated');
        var pubDate = pubNode ? formatPubDate(pubNode.textContent.trim()) : '';

        var durNode = node.getElementsByTagName('itunes:duration')[0];
        var duration = durNode ? durNode.textContent.trim() : '';

        var audioUrl = extractAudioUrlFromItem(node);

        var contentEncoded = node.getElementsByTagName('content:encoded')[0];
        var descNode = node.querySelector('description, summary, content');
        var rawBody = (contentEncoded && contentEncoded.textContent) || (descNode && descNode.textContent) || '';
        var cleanText = cleanRssHtmlToText(rawBody);

        var linkNode = node.querySelector('link');
        var articleUrl = '';
        if (linkNode) {
          articleUrl = (linkNode.getAttribute('href') || linkNode.textContent || '').trim();
        }
        var guidNode = node.querySelector('guid, id');
        var epId = (guidNode && guidNode.textContent.trim()) || articleUrl || (check.url + '#' + idx);

        return {
          id: epId,
          title: title,
          pubDate: pubDate,
          duration: duration,
          audioUrl: audioUrl,
          articleUrl: articleUrl,
          cleanText: cleanText
        };
      });

      visibleEpisodeCount = Math.min(PAGE_SIZE, allParsedEpisodes.length);
      saveCustomFeed(currentChannelTitle, check.url);
      showStatus(
        zh
          ? '✅ 已加载「' + currentChannelTitle + '」共 ' + allParsedEpisodes.length + ' 期节目'
          : '✅ Loaded "' + currentChannelTitle + '" (' + allParsedEpisodes.length + ' episodes)',
        false,
        false
      );
      renderEpisodeList();
    } catch (err) {
      console.error('RSS fetch failed:', err);
      allParsedEpisodes = [];
      renderEpisodeList();
      var errMsg = (err && err.message) ? String(err.message) : '';
      var isBrowserBlock = errMsg.indexOf('Failed to fetch') !== -1 || errMsg.indexOf('NetworkError') !== -1 || errMsg.indexOf('Load failed') !== -1;
      if (isBrowserBlock) {
        showStatus(
          zh
            ? '❌ 当前手机内置浏览器拦截了代理请求（或网络波动）。请尝试关闭浏览器“广告拦截/省流模式”，或使用 Chrome / Edge / Safari 打开本页。'
            : '❌ Connection blocked by browser privacy/data-saver settings or network error. Please try Chrome / Safari / Edge.',
          true,
          false
        );
      } else {
        showStatus(
          zh
            ? '❌ 解析失败 (' + escapeHtml(errMsg) + ')：请更换其他精选频道或稍后重试。'
            : '❌ Failed to load feed (' + escapeHtml(errMsg) + '). Please try another channel.',
          true,
          false
        );
      }
    } finally {

      isFetchingFeed = false;
      if (fetchBtn) fetchBtn.disabled = false;
    }
  }

  async function fetchFullArticleText(articleUrl) {
    if (!articleUrl || !/^https?:\/\//i.test(articleUrl)) return '';
    var secureUrl = articleUrl.replace(/^http:\/\//i, 'https://');
    try {
      var res = await fetchWithTimeout(getProxyBase() + encodeURIComponent(secureUrl), 15000);
      if (!res.ok) return '';
      var html = await res.text();
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var container = doc.querySelector('article, main, [role="main"], .entry-content, .post-content') || doc.body;
      if (!container) return '';
      var paras = Array.from(container.querySelectorAll('p'))
        .map(function (p) { return (p.textContent || '').trim(); })
        .filter(function (t) { return t.length >= 35 && !/^cookie|subscribe|sign up|copyright/i.test(t); });
      if (paras.length === 0) return '';
      return cleanRssHtmlToText(paras.join('\n\n'));
    } catch (e) {
      return '';
    }
  }

  function inferAudioMime(ext) {
    var map = {
      '.mp3': 'audio/mpeg',
      '.m4a': 'audio/mp4',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.aac': 'audio/aac'
    };
    return map[ext] || 'audio/mpeg';
  }

  async function importEpisode(idx) {
    var ep = allParsedEpisodes[idx];
    if (!ep || activeEpisodeId) return;
    var zh = isUiZh();

    // 分支 A：短图文 RSS -> 摘要过短时自动抓取全文后导入 Text TTS 引擎
    if (!ep.audioUrl) {
      activeEpisodeId = ep.id;
      renderEpisodeList();
      var bodyText = ep.cleanText || '';
      if (bodyText.length < 150 && ep.articleUrl) {
        showStatus(zh ? '⏳ 正在提取完整文章正文...' : '⏳ Extracting full article text...', false, true);
        var fullFetched = await fetchFullArticleText(ep.articleUrl);
        if (fullFetched && fullFetched.length > bodyText.length) {
          bodyText = fullFetched;
          ep.cleanText = fullFetched;
        }
      }
      activeEpisodeId = '';
      renderEpisodeList();

      var fullText = (ep.title ? ep.title + '.\n\n' : '') + bodyText;
      if (!fullText.trim()) {
        showStatus(zh ? '❌ 该条目正文为空，无法导入跟读。' : '❌ Empty article text.', true, false);
        return;
      }
      var ttsArea = document.getElementById('ttsInputArea');
      if (ttsArea) {
        if (typeof window.onTtsLangChange === 'function') {
          window.onTtsLangChange('en');
          var langSel = document.getElementById('ttsLangSelect');
          if (langSel) langSel.value = 'en';
        }
        ttsArea.value = fullText.slice(0, MAX_TEXT_CHARS);
        if (typeof window.switchModeTab === 'function') {
          window.switchModeTab('tts');
        }
        if (typeof window.buildTtsSentenceCards === 'function') {
          window.buildTtsSentenceCards();
        }
        markEpisodeImported(ep.id);
        renderEpisodeList();
        showStatus(zh ? '✅ 短图文已导入文本跟读区！' : '✅ Article imported to Text TTS!', false, true);
      }
      return;
    }

    // 分支 B：音频播客 -> 通过 Worker 代理下载 MP3 流并封装标准 audio/* File 送入 handleFiles
    activeEpisodeId = ep.id;
    renderEpisodeList();
    showStatus(zh ? '⏳ 正在下载播客音频（≤15MB）...' : '⏳ Downloading podcast audio (≤15MB)...', false, true);

    try {
      var secureAudioUrl = ep.audioUrl.replace(/^http:\/\//i, 'https://');
      var audioProxyUrl = getProxyBase() + encodeURIComponent(secureAudioUrl);
      var res = await fetchWithTimeout(audioProxyUrl, FETCH_TIMEOUT_MS);
      if (!res.ok) throw new Error('Audio HTTP ' + res.status);

      var contentLen = parseInt(res.headers.get('content-length') || '0', 10);
      if (contentLen > MAX_AUDIO_BYTES) {
        throw new Error('SIZE_LIMIT');
      }

      var blob = await res.blob();
      if (!blob || blob.size === 0) {
        throw new Error('EMPTY_AUDIO');
      }
      if (blob.size > MAX_AUDIO_BYTES) {
        throw new Error('SIZE_LIMIT');
      }

      var safeTitle = sanitizeFilename(currentChannelTitle + '_' + ep.title);
      var extMatch = secureAudioUrl.match(/\.(mp3|m4a|wav|ogg|aac)(\?|$)/i);
      var ext = extMatch ? ('.' + extMatch[1].toLowerCase()) : '.mp3';
      var standardMime = (blob.type && blob.type.indexOf('audio/') === 0) ? blob.type : inferAudioMime(ext);
      var file = new File([blob], safeTitle + ext, { type: standardMime });

      if (typeof window.handleFiles === 'function') {
        await window.handleFiles([file]);
        markEpisodeImported(ep.id);
        showStatus(zh ? '✅ 音频已导入并完成声波断句！' : '✅ Audio imported & sliced!', false, true);
        var segWrap = document.getElementById('segmentList');
        if (segWrap && typeof segWrap.scrollIntoView === 'function') {
          segWrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      } else {
        throw new Error('handleFiles missing');
      }
    } catch (err) {
      console.error('Episode audio import failed:', err);
      if (err && err.message === 'SIZE_LIMIT') {
        showStatus(
          zh
            ? '⚠️ 单集音频超过 15MB 限制，为保障手机解码流畅已取消加载，请选择 15 分钟内节目或本地导入。'
            : '⚠️ Episode exceeds the 15MB limit. Please choose a shorter episode (~15 mins) or import a local file.',
          true,
          true
        );
      } else {
        showStatus(
          zh
            ? '❌ 音频下载超时或源站限制，建议重试或选择其他节目。'
            : '❌ Audio download timed out or blocked by host. Please try again.',
          true,
          true
        );
      }
    } finally {
      activeEpisodeId = '';
      renderEpisodeList();
    }
  }

  function renderEpisodeList() {
    var listEl = document.getElementById('rssEpisodeList');
    var moreBtn = document.getElementById('rssLoadMoreBtn');
    if (!listEl) return;

    var zh = isUiZh();
    if (allParsedEpisodes.length === 0) {
      listEl.innerHTML = '';
      if (moreBtn) moreBtn.style.display = 'none';
      return;
    }

    var importedSet = getImportedSet();
    var slice = allParsedEpisodes.slice(0, visibleEpisodeCount);

    listEl.innerHTML = slice.map(function (ep, idx) {
      var isAudio = !!ep.audioUrl;
      var isDone = importedSet.indexOf(ep.id) !== -1;
      var isBusy = activeEpisodeId === ep.id;

      var typeTag = isAudio ? '🎧 MP3' : '📄 TTS';
      var metaParts = [typeTag];
      if (ep.pubDate) metaParts.push(ep.pubDate);
      if (ep.duration) metaParts.push(ep.duration);
      if (isDone) metaParts.push(zh ? '✓ 已导入' : '✓ Imported');

      var btnLabel = isBusy
        ? (zh ? '导入中...' : 'Loading...')
        : (isAudio ? (zh ? '导入跟读' : 'Shadow Audio') : (zh ? '导入朗读' : 'Shadow Text'));

      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--control-bg);">' +
        '<div style="flex:1;min-width:0;">' +
        '<div style="font-size:13px;font-weight:600;color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + escapeHtml(ep.title) + '">' + escapeHtml(ep.title) + '</div>' +
        '<div style="font-size:11px;color:var(--text-sub);margin-top:2px;">' + escapeHtml(metaParts.join(' · ')) + '</div>' +
        '</div>' +
        '<button type="button" class="btn-sec btn-mini" style="white-space:nowrap;flex-shrink:0;" ' + (activeEpisodeId ? 'disabled' : '') + ' onclick="window.EchoRss.importEp(' + idx + ')">' + escapeHtml(btnLabel) + '</button>' +
        '</div>';
    }).join('');

    if (moreBtn) {
      if (visibleEpisodeCount < allParsedEpisodes.length) {
        moreBtn.style.display = 'block';
        moreBtn.textContent = zh
          ? '加载更多历史节目 (已显示 ' + visibleEpisodeCount + ' / ' + allParsedEpisodes.length + ')'
          : 'Load More Episodes (' + visibleEpisodeCount + ' / ' + allParsedEpisodes.length + ')';
      } else {
        moreBtn.style.display = 'none';
      }
    }
  }

  function renderSavedFeedsBar() {
    var wrap = document.getElementById('rssSavedFeedsWrap');
    if (!wrap) return;
    var list = getSavedFeeds();
    if (list.length === 0) {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
      return;
    }
    var zh = isUiZh();
    wrap.style.display = 'flex';
    var label = '<span style="font-size:11px;color:var(--text-sub);align-self:center;">' + (zh ? '📌 已存频道：' : '📌 Saved:') + '</span>';
    var chips = list.map(function (item, idx) {
      return '<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:3px 8px;border-radius:999px;background:var(--control-bg);border:1px solid var(--border);">' +
        '<a href="javascript:void(0)" style="text-decoration:none;color:var(--text-main);max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" onclick="window.EchoRss.loadSaved(' + idx + ')">' + escapeHtml(item.title) + '</a>' +
        '<span style="cursor:pointer;color:var(--text-sub);font-weight:bold;" onclick="window.EchoRss.delSaved(' + idx + ')">×</span>' +
        '</span>';
    }).join('');
    wrap.innerHTML = label + chips;
  }

  function renderPanelContent() {
    var zh = isUiZh();
    var cn = isChinaZone();

    var titleEl = document.getElementById('rssPanelTitleText');
    var toggleEl = document.getElementById('rssPanelToggleText');
    var presetLabelEl = document.getElementById('rssPresetsLabelText');
    var inputEl = document.getElementById('rssCustomUrlInput');
    var fetchBtnEl = document.getElementById('rssFetchBtn');
    var moreTitleEl = document.getElementById('rssMoreCatalogTitleText');
    var policyEl = document.getElementById('rssPolicyHint');

    if (titleEl) titleEl.textContent = zh ? '🎙️ 在线播客与学习 RSS 导入' : '🎙️ Online Podcast & RSS Import';
    if (toggleEl) toggleEl.textContent = zh ? '点击展开 ▾' : 'Tap to expand ▾';
    if (presetLabelEl) presetLabelEl.textContent = zh ? '✨ 内置 6 黄金学习源（一键拉取）：' : '✨ 6 Featured Learning Channels (1-Click Fetch):';
    if (inputEl) inputEl.placeholder = zh ? '粘贴 HTTPS 播客 / 学习 RSS 链接...' : 'Paste HTTPS Podcast / RSS XML URL...';
    if (fetchBtnEl) fetchBtnEl.textContent = zh ? '解析' : 'Fetch';
    if (moreTitleEl) moreTitleEl.textContent = zh ? '📚 扩展推荐资源库（点击一键填入）' : '📚 More Recommended Feeds (Tap to Fill)';

    if (policyEl) {
      if (cn) {
        policyEl.textContent = zh
          ? '仅限外语学习与科普用途；支持白名单内安全源，单集音频 ≤ 15MB / 短图文 ≤ 5,000 字。'
          : 'For language learning & science study only. Supports verified safe feeds (audio ≤ 15MB / text ≤ 5,000 chars).';
      } else {
        policyEl.textContent = zh
          ? '仅供个人语言学习使用；支持任意 HTTPS RSS 源，单集音频 ≤ 15MB / 短图文 ≤ 5,000 字。'
          : 'For language learning & personal study. Supports HTTPS RSS feeds (audio ≤ 15MB / text ≤ 5,000 chars).';
      }
    }

    var presets = cn ? CN_PRESETS : EN_PRESETS;
    var gridEl = document.getElementById('rssPresetGrid');
    if (gridEl) {
      gridEl.innerHTML = presets.map(function (p) {
        var sub = zh ? p.tagZh : p.tagEn;
        return '<button type="button" class="btn-sec" style="text-align:left;padding:7px 10px;border-radius:10px;display:flex;flex-direction:column;gap:2px;" onclick="window.EchoRss.loadPreset(\'' + p.id + '\')">' +
          '<span style="font-size:12px;font-weight:700;color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;">' + escapeHtml(p.title) + '</span>' +
          '<span style="font-size:10px;color:var(--text-sub);">' + escapeHtml(sub) + '</span>' +
          '</button>';
      }).join('');
    }

    var quickList = cn
      ? [FEEDS_POOL.zenHabits, FEEDS_POOL.bbcGrammar, FEEDS_POOL.nasaNews]
      : [FEEDS_POOL.nprShortWave, FEEDS_POOL.nasaNews, FEEDS_POOL.zenHabits];

    var quickEl = document.getElementById('rssQuickTags');
    if (quickEl) {
      quickEl.innerHTML = quickList.map(function (q) {
        return '<button type="button" class="btn-sec btn-mini" style="font-size:11px;" onclick="window.EchoRss.loadPreset(\'' + q.id + '\')">+ ' + escapeHtml(q.title) + '</button>';
      }).join('');
    }

        var catalogIds = cn
      ? ['bbcGrammar', 'earthSky', 'scienceNews', 'nasaNews', 'zenHabits']
      : ['nprIndicator', 'nprShortWave', 'nprLifeKit', 'bbcGrammar', 'scienceNews', 'nasaNews', 'zenHabits', 'hackerNews'];

    var catEl = document.getElementById('rssCatalogList');
    if (catEl) {
      catEl.innerHTML = catalogIds.map(function (id) {
        var item = FEEDS_POOL[id];
        if (!item) return '';
        var desc = zh ? item.tagZh : item.tagEn;
        return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px;border-radius:8px;background:var(--control-bg);">' +
          '<div style="min-width:0;flex:1;">' +
          '<div style="font-weight:600;color:var(--text-main);">' + escapeHtml(item.title) + '</div>' +
          '<div style="font-size:11px;color:var(--text-sub);">' + escapeHtml(desc) + '</div>' +
          '</div>' +
          '<button type="button" class="btn-sec btn-mini" onclick="window.EchoRss.loadPreset(\'' + item.id + '\')">' + (zh ? '填入解析' : 'Use') + '</button>' +
          '</div>';
      }).join('');
    }

    renderSavedFeedsBar();
    renderEpisodeList();
  }

  function injectRssPanel() {
    var anchor = document.getElementById('cloudGuideBar') || document.getElementById('urlImportBox') || document.getElementById('dropZone');
    if (!anchor || document.getElementById('rssImportPanel')) return;

    var panel = document.createElement('details');
    panel.id = 'rssImportPanel';
    panel.style.cssText = 'margin-top: -6px; margin-bottom: 16px; background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 10px 14px; box-shadow: var(--shadow); max-width: 100%; min-width: 0;';

    panel.innerHTML =
      '<summary style="cursor:pointer;font-weight:700;font-size:13px;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--text-main);">' +
      '<span id="rssPanelTitleText"></span>' +
      '<span id="rssPanelToggleText" style="font-size:12px;color:var(--text-sub);white-space:nowrap;flex-shrink:0;"></span>' +
      '</summary>' +
      '<div style="margin-top:12px;min-width:0;">' +
      '<div id="rssPresetsLabelText" style="font-size:12px;color:var(--text-sub);margin-bottom:6px;font-weight:600;"></div>' +
      '<div id="rssPresetGrid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-bottom:10px;"></div>' +
      '<div id="rssSavedFeedsWrap" style="display:none;flex-wrap:wrap;gap:6px;margin-bottom:8px;"></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
      '<input type="url" id="rssCustomUrlInput" style="flex:1 1 160px;min-width:0;border:1px solid var(--border);background:var(--control-bg);color:var(--text-main);padding:8px 11px;border-radius:10px;font-size:13px;outline:none;" />' +
      '<button type="button" id="rssFetchBtn" class="btn-main" style="padding:8px 14px;white-space:nowrap;font-size:13px;" onclick="window.EchoRss.fetchCustom()"></button>' +
      '</div>' +
      '<div id="rssQuickTags" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;"></div>' +
      '<details style="font-size:12px;margin-bottom:8px;color:var(--text-sub);">' +
      '<summary id="rssMoreCatalogTitleText" style="cursor:pointer;font-weight:600;"></summary>' +
      '<div id="rssCatalogList" style="margin-top:6px;display:flex;flex-direction:column;gap:5px;"></div>' +
      '</details>' +
      '<div id="rssPolicyHint" style="font-size:11px;color:var(--text-sub);line-height:1.45;margin-bottom:6px;"></div>' +
      '<div id="rssStatusBanner" style="display:none;font-size:12px;padding:7px 10px;border-radius:8px;margin-bottom:8px;"></div>' +
      '<div id="rssEpisodeList" style="display:flex;flex-direction:column;gap:6px;max-height:340px;overflow-y:auto;"></div>' +
      '<button type="button" id="rssLoadMoreBtn" class="btn-sec btn-mini" style="display:none;width:100%;margin-top:8px;" onclick="window.EchoRss.loadMore()"></button>' +
      '</div>';

    anchor.parentNode.insertBefore(panel, anchor.nextSibling);
    renderPanelContent();
    setTimeout(renderPanelContent, 400);

    var prevLangHook = window.onEchoFlowLangChanged;
    window.onEchoFlowLangChanged = function (newLang) {
      if (typeof prevLangHook === 'function') prevLangHook(newLang);
      renderPanelContent();
    };
  }

  window.EchoRss = {
    loadPreset: function (id) {
      var item = FEEDS_POOL[id];
      if (!item) return;
      loadRssFeed(item.url, item.title);
    },
    fetchCustom: function () {
      var inputEl = document.getElementById('rssCustomUrlInput');
      if (!inputEl) return;
      loadRssFeed(inputEl.value, '');
    },
    importEp: function (idx) {
      importEpisode(idx);
    },
    loadMore: function () {
      visibleEpisodeCount = Math.min(allParsedEpisodes.length, visibleEpisodeCount + PAGE_SIZE);
      renderEpisodeList();
    },
    loadSaved: function (idx) {
      var list = getSavedFeeds();
      if (list[idx]) loadRssFeed(list[idx].url, list[idx].title);
    },
    delSaved: function (idx) {
      var list = getSavedFeeds();
      if (list[idx]) removeSavedFeed(list[idx].url);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectRssPanel);
  } else {
    injectRssPanel();
  }
})();
