/**
 * EchoFlow Podcast & RSS Importer (rss-import.js)
 * 双轨制隔离配置 + 音视频/短图文双模兼容 + 原生零依赖 XML 解析
 */
(function () {
  // 1. 严格遵循域名防折叠规范（全部使用数组拼接）
  var DOMAIN_CN_MAIN = ['xingzheji', 'com'].join('.');
  var DOMAIN_EN_MAIN = ['alexghuang', 'com'].join('.');
  var PROXY_CN = 'https://' + ['rss', 'xingzheji', 'com'].join('.') + '/?url=';
  var PROXY_EN = 'https://' + ['rss', 'alexghuang', 'com'].join('.') + '/?url=';

  var MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15MB 硬上限
  var MAX_TEXT_CHARS = 5000;              // 短图文上限 5,000 字符
  var PAGE_SIZE = 10;                     // 首屏展示 10 条，每次展开 10 条
  var MAX_ITEMS = 50;                     // 单源最多加载 50 条
  var FETCH_TIMEOUT_MS = 30000;           // 30 秒超时保护

  var SAVED_FEEDS_KEY = 'echoflow_rss_saved_feeds_v1';
  var IMPORTED_ITEMS_KEY = 'echoflow_rss_imported_v1';

  // 2. 双轨制环境判断（域名死锁优先，本地调试回退界面语言）
  function isChinaZone() {
    var host = (window.location && window.location.hostname) ? window.location.hostname.toLowerCase() : '';
    if (host.indexOf(DOMAIN_CN_MAIN) !== -1) return true;
    if (host.indexOf(DOMAIN_EN_MAIN) !== -1) return false;
    var lang = (window.EchoI18n && window.EchoI18n.currentLang) || document.documentElement.lang || 'en';
    return String(lang).toLowerCase().indexOf('zh') === 0;
  }

  function isUiZh() {
    var lang = (window.EchoI18n && typeof window.EchoI18n.getLang === 'function')
      ? window.EchoI18n.getLang()
      : (document.documentElement.lang || 'en');
    return String(lang).toLowerCase().indexOf('zh') === 0;
  }


  function getProxyBase() {
    return isChinaZone() ? PROXY_CN : PROXY_EN;
  }

  // 3. 预设源与白名单配置（全部域名数组防折叠）
  var FEEDS_POOL = {
    bbc6min: {
      id: 'bbc6min',
      title: 'BBC 6 Minute English',
      tagZh: '英式科普 · 6分钟',
      tagEn: '6 Min · Science & Life',
      url: 'https://' + ['feeds', 'bbci', 'co', 'uk'].join('.') + '/learningenglish/english/features/6-minute-english/rss'
    },
    bbcIdiom: {
      id: 'bbcIdiom',
      title: 'BBC The English We Speak',
      tagZh: '地道习语 · 3分钟',
      tagEn: '3 Min · Daily Idioms',
      url: 'https://' + ['podcasts', 'files', 'bbci', 'co', 'uk'].join('.') + '/p02pc9tn.rss'
    },
    bbcGrammar: {
      id: 'bbcGrammar',
      title: 'BBC 6 Minute Grammar',
      tagZh: '实用语法 · 6分钟',
      tagEn: '6 Min · Grammar',
      url: 'https://' + ['podcasts', 'files', 'bbci', 'co', 'uk'].join('.') + '/p02pc9wq.rss'
    },
    bbcNewsround: {
      id: 'bbcNewsround',
      title: 'BBC Newsround',
      tagZh: '趣味新闻 · 短图文',
      tagEn: 'Short Text · Youth News',
      url: 'https://' + ['feeds', 'bbci', 'co', 'uk'].join('.') + '/newsround/rss.xml'
    },
    voaLearning: {
      id: 'voaLearning',
      title: 'VOA Learning English',
      tagZh: '慢速美音 · 3-5分钟',
      tagEn: '3-5 Min · Slow US English',
      url: 'https://' + ['learningenglish', 'voanews', 'com'].join('.') + '/api/z$pyvev$po'
    },
    earthSky: {
      id: 'earthSky',
      title: 'EarthSky',
      tagZh: '自然天文 · 短科普',
      tagEn: 'Short Text · Nature & Space',
      url: 'https://' + ['earthsky', 'org'].join('.') + '/feed/'
    },
    nprIndicator: {
      id: 'nprIndicator',
      title: 'NPR The Indicator',
      tagZh: '商业经济 · 7-9分钟',
      tagEn: '7-9 Min · Business',
      url: 'https://' + ['feeds', 'npr', 'org'].join('.') + '/510325/podcast.xml'
    },
    nprShortWave: {
      id: 'nprShortWave',
      title: 'NPR Short Wave',
      tagZh: '趣味科学 · 5-8分钟',
      tagEn: '5-8 Min · Fun Science',
      url: 'https://' + ['feeds', 'npr', 'org'].join('.') + '/510351/podcast.xml'
    },
    scienceNews: {
      id: 'scienceNews',
      title: 'Science News Explores',
      tagZh: '青少年科学 · 短图文',
      tagEn: 'Short Text · Science',
      url: 'https://' + ['www', 'snexplores', 'org'].join('.') + '/feed'
    },
    nasaNews: {
      id: 'nasaNews',
      title: 'NASA Breaking News',
      tagZh: '太空探索 · 短新闻稿',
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
      tagZh: '生活效率指南 · 8-12分钟',
      tagEn: '8-12 Min · Life Tips',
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
      tagZh: '极简自律短文 · 句式工整',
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
      tagZh: '互联网与 AI 快讯摘要',
      tagEn: 'Short Text · AI & Tech',
      url: 'https://' + ['techcrunch', 'com'].join('.') + '/feed/'
    }
  };

  // 国内区 6 黄金源（纯学习与自然科学，避开时政新闻）
  var CN_PRESETS = [
    FEEDS_POOL.bbc6min,
    FEEDS_POOL.bbcIdiom,
    FEEDS_POOL.bbcGrammar,
    FEEDS_POOL.earthSky,
    FEEDS_POOL.scienceNews,
    FEEDS_POOL.nasaNews
  ];

  // 海外区 6 黄金源
  var EN_PRESETS = [
    FEEDS_POOL.bbc6min,
    FEEDS_POOL.bbcIdiom,
    FEEDS_POOL.bbcNewsround,
    FEEDS_POOL.voaLearning,
    FEEDS_POOL.earthSky,
    FEEDS_POOL.nprIndicator
  ];

  // 国内区白名单根域名（严格防折叠）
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

  // 4 步原生文本清洗流水线（防 XSS + 剥离 HTML + 清理噪音 + 5000字截断）
  function cleanRssHtmlToText(rawHtml) {
    if (!rawHtml) return '';
    try {
      var doc = new DOMParser().parseFromString(String(rawHtml), 'text/html');
      var badTags = doc.querySelectorAll('script, style, iframe, object, embed, img, figure, noscript');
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
      var raw = localStorage.getItem(SAVED_FEEDS_KEY);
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
      localStorage.setItem(SAVED_FEEDS_KEY, JSON.stringify(list));
    } catch (e) {}
    renderSavedFeedsBar();
  }

  function removeSavedFeed(url) {
    var list = getSavedFeeds().filter(function (item) { return item.url !== url; });
    try {
      localStorage.setItem(SAVED_FEEDS_KEY, JSON.stringify(list));
    } catch (e) {}
    renderSavedFeedsBar();
  }

  function getImportedSet() {
    try {
      var raw = localStorage.getItem(IMPORTED_ITEMS_KEY);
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
      localStorage.setItem(IMPORTED_ITEMS_KEY, JSON.stringify(arr));
    } catch (e) {}
  }

  function showStatus(msg, isError) {
    var banner = document.getElementById('rssStatusBanner');
    if (!banner) return;
    if (!msg) {
      banner.style.display = 'none';
      return;
    }
    banner.style.display = 'block';
    banner.textContent = msg;
    banner.style.background = isError ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)';
    banner.style.color = isError ? '#dc2626' : '#059669';
    banner.style.border = isError ? '1px solid rgba(239, 68, 68, 0.25)' : '1px solid rgba(16, 185, 129, 0.25)';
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
          msg: '当前仅支持已收录的安全外语学习与科普源；其他内容您可直接复制文本或拍照导入跟读。'
        };
      }
    }
    return { ok: true, url: trimmed };
  }

  async function fetchWithTimeout(url, timeoutMs) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs || FETCH_TIMEOUT_MS);
    try {
      var res = await fetch(url, { signal: controller.signal });
      return res;
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadRssFeed(rawUrl, presetTitle) {
    if (isFetchingFeed) return;
    var zh = isUiZh();
    var check = validateFeedUrl(rawUrl);
    if (!check.ok) {
      showStatus(check.msg, true);
      return;
    }

    var inputEl = document.getElementById('rssCustomUrlInput');
    if (inputEl) inputEl.value = check.url;

    isFetchingFeed = true;
    var fetchBtn = document.getElementById('rssFetchBtn');
    if (fetchBtn) fetchBtn.disabled = true;
    showStatus(zh ? '⏳ 正在解析节目列表...' : '⏳ Fetching & parsing feed...', false);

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

        var enclosure = node.querySelector('enclosure');
        var audioUrl = '';
        if (enclosure) {
          var encUrl = enclosure.getAttribute('url') || '';
          var encType = enclosure.getAttribute('type') || '';
          if (encUrl && (encType.indexOf('audio') !== -1 || /\.(mp3|m4a|wav|ogg|aac)(\?|$)/i.test(encUrl))) {
            audioUrl = encUrl;
          }
        }
        if (!audioUrl) {
          var linkEnc = node.querySelector('link[rel="enclosure"]');
          if (linkEnc && linkEnc.getAttribute('href')) {
            audioUrl = linkEnc.getAttribute('href');
          }
        }

        var contentEncoded = node.getElementsByTagName('content:encoded')[0];
        var descNode = node.querySelector('description, summary, content');
        var rawBody = (contentEncoded && contentEncoded.textContent) || (descNode && descNode.textContent) || '';
        var cleanText = cleanRssHtmlToText(rawBody);

        var linkNode = node.querySelector('link');
        var guidNode = node.querySelector('guid, id');
        var epId = (guidNode && guidNode.textContent.trim()) ||
          (linkNode && (linkNode.getAttribute('href') || linkNode.textContent.trim())) ||
          (check.url + '#' + idx);

        return {
          id: epId,
          title: title,
          pubDate: pubDate,
          duration: duration,
          audioUrl: audioUrl,
          cleanText: cleanText
        };
      });

      visibleEpisodeCount = Math.min(PAGE_SIZE, allParsedEpisodes.length);
      saveCustomFeed(currentChannelTitle, check.url);
      showStatus(
        zh
          ? '✅ 已加载「' + currentChannelTitle + '」共 ' + allParsedEpisodes.length + ' 期节目'
          : '✅ Loaded "' + currentChannelTitle + '" (' + allParsedEpisodes.length + ' episodes)',
        false
      );
      renderEpisodeList();
    } catch (err) {
      console.error('RSS fetch failed:', err);
      allParsedEpisodes = [];
      renderEpisodeList();
      showStatus(
        zh
          ? '❌ 解析失败：该源暂时无法连接或格式不兼容，请更换其他精选频道或稍后重试。'
          : '❌ Failed to load feed. Please verify the RSS URL or try another channel.',
        true
      );
    } finally {
      isFetchingFeed = false;
      if (fetchBtn) fetchBtn.disabled = false;
    }
  }

  async function importEpisode(idx) {
    var ep = allParsedEpisodes[idx];
    if (!ep || activeEpisodeId) return;
    var zh = isUiZh();

    // 分支 A：短图文 RSS -> 直接导入 Text TTS 引擎
    if (!ep.audioUrl) {
      var fullText = (ep.title ? ep.title + '.\n\n' : '') + (ep.cleanText || '');
      if (!fullText.trim()) {
        showStatus(zh ? '❌ 该条目正文为空，无法导入跟读。' : '❌ Empty article text.', true);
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
        showStatus(zh ? '✅ 短图文已导入文本跟读区！' : '✅ Article imported to Text TTS!', false);
      }
      return;
    }

    // 分支 B：音频播客 -> 通过 Worker 代理下载 MP3 流并封装 File 送入 handleFiles
    activeEpisodeId = ep.id;
    renderEpisodeList();
    showStatus(zh ? '⏳ 正在通过代理下载音频流（≤15MB）...' : '⏳ Downloading audio via proxy (≤15MB)...', false);

    try {
      var audioProxyUrl = getProxyBase() + encodeURIComponent(ep.audioUrl);
      var res = await fetchWithTimeout(audioProxyUrl, FETCH_TIMEOUT_MS);
      if (!res.ok) throw new Error('Audio HTTP ' + res.status);

      var contentLen = parseInt(res.headers.get('content-length') || '0', 10);
      if (contentLen > MAX_AUDIO_BYTES) {
        throw new Error('SIZE_LIMIT');
      }

      var blob = await res.blob();
      if (blob.size > MAX_AUDIO_BYTES) {
        throw new Error('SIZE_LIMIT');
      }

      var safeTitle = sanitizeFilename(currentChannelTitle + '_' + ep.title);
      var extMatch = ep.audioUrl.match(/\.(mp3|m4a|wav|ogg|aac)(\?|$)/i);
      var ext = extMatch ? ('.' + extMatch[1].toLowerCase()) : '.mp3';
      var file = new File([blob], safeTitle + ext, { type: blob.type || 'audio/mpeg' });

      if (typeof window.handleFiles === 'function') {
        await window.handleFiles([file]);
        markEpisodeImported(ep.id);
        showStatus(zh ? '✅ 音频已导入并完成声波断句！' : '✅ Audio imported & sliced!', false);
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
          true
        );
      } else {
        showStatus(
          zh
            ? '❌ 音频下载超时或源站限制，建议重试或选择其他节目。'
            : '❌ Audio download timed out or blocked by host. Please try again.',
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

      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid var(--border,#e2e8f0);background:var(--bg,#f8fafc);">' +
        '<div style="flex:1;min-width:0;">' +
        '<div style="font-size:13px;font-weight:600;color:var(--text-main,#1e293b);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + escapeHtml(ep.title) + '">' + escapeHtml(ep.title) + '</div>' +
        '<div style="font-size:11px;color:var(--text-sub,#64748b);margin-top:2px;">' + escapeHtml(metaParts.join(' · ')) + '</div>' +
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
      return '<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:3px 8px;border-radius:999px;background:var(--bg,#f1f5f9);border:1px solid var(--border,#e2e8f0);">' +
        '<a href="javascript:void(0)" style="text-decoration:none;color:var(--text-main,#1e293b);max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" onclick="window.EchoRss.loadSaved(' + idx + ')">' + escapeHtml(item.title) + '</a>' +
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
      policyEl.textContent = cn
        ? '仅限外语学习与科普用途；支持白名单内安全源，单集音频 ≤ 15MB / 短图文 ≤ 5,000 字。'
        : 'For language learning & personal study. Supports HTTPS RSS feeds (audio ≤ 15MB / text ≤ 5,000 chars).';
    }

    // 渲染 6 个内置黄金源按钮
    var presets = cn ? CN_PRESETS : EN_PRESETS;
    var gridEl = document.getElementById('rssPresetGrid');
    if (gridEl) {
      gridEl.innerHTML = presets.map(function (p) {
        var sub = zh ? p.tagZh : p.tagEn;
        return '<button type="button" class="btn-sec" style="text-align:left;padding:7px 10px;border-radius:10px;display:flex;flex-direction:column;gap:2px;" onclick="window.EchoRss.loadPreset(\'' + p.id + '\')">' +
          '<span style="font-size:12px;font-weight:700;color:var(--text-main,#1e293b);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;">' + escapeHtml(p.title) + '</span>' +
          '<span style="font-size:10px;color:var(--text-sub,#64748b);">' + escapeHtml(sub) + '</span>' +
          '</button>';
      }).join('');
    }

    // 渲染快捷试听标签 & 扩展推荐库（按双轨制自动隔离过滤）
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
      : ['nprShortWave', 'scienceNews', 'nasaNews', 'bbcGrammar', 'bbcMain', 'nprLifeKit', 'hbrFeed', 'zenHabits', 'hackerNews', 'techCrunch'];

    var catEl = document.getElementById('rssCatalogList');
    if (catEl) {
      catEl.innerHTML = catalogIds.map(function (id) {
        var item = FEEDS_POOL[id];
        if (!item) return '';
        var desc = zh ? item.tagZh : item.tagEn;
        return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px;border-radius:8px;background:var(--bg,#f8fafc);">' +
          '<div style="min-width:0;flex:1;">' +
          '<div style="font-weight:600;color:var(--text-main,#1e293b);">' + escapeHtml(item.title) + '</div>' +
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
      
    // 挂接全局语言热切换钩子，实时刷新面板双语标签（合规与代理始终死锁域名）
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
