/**
 * EchoFlow V2.2 - Tab 2 (8-Language Text TTS + Star/Vocab Export) & Tab 3 (8-Language Photo OCR)
 */
(function () {
  var t = function (key, vars) {
    if (window.EchoI18n && typeof window.EchoI18n.t === 'function') {
      return window.EchoI18n.t(key, vars);
    }
    return key;
  };

        // 本地自托管路径（核心引擎 + 英语/法语 4.0.0_fast 轻量包，0 延迟秒开）
  var LOCAL_OCR_DIR = './ocr';
  var LOCAL_TESSERACT_JS = LOCAL_OCR_DIR + '/tesseract.min.js';
  var LOCAL_WORKER_JS = LOCAL_OCR_DIR + '/worker.min.js';
  var LOCAL_CORE_SIMD = LOCAL_OCR_DIR + '/tesseract-core-simd.wasm.js';
  var LOCAL_CORE_COMPAT = LOCAL_OCR_DIR + '/tesseract-core.wasm.js';
  var LOCAL_OCR_LANGS = ['eng', 'fra'];

  // 引擎主备加载列表（优先本地 ./ocr，若缺失自动无缝降级至全球双源 CDN）
var TESSERACT_CDN_LIST = [
  LOCAL_TESSERACT_JS,
  'https://fastly.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'
];

// 其余 6 国语种全球高速轻量模型 CDN（4.0.0_fast，按需下载并缓存）
var REMOTE_LANG_URL = 'https://fastly.jsdelivr.net/gh/naptha/tessdata@gh-pages/4.0.0_fast';

  // 8 大欧亚语种配置映射
  var LANG_CONFIG = {
    en: {
      bcp47: 'en-US',
      voiceRegex: /^en\b/i,
      preferRegex: /^en(-|_)(US|GB)/i,
      ocrCode: 'eng',
      sample: 'Good morning, Alex! Learning a language is not about memorizing isolated words. Instead, it is about listening closely to natural rhythm and shadowing short sentences aloud every day.'
    },
    zh: {
      bcp47: 'zh-CN',
      voiceRegex: /^zh\b/i,
      preferRegex: /^zh(-|_)(CN|TW|HK)/i,
      ocrCode: 'chi_sim',
      sample: '早上好！学习一门语言不在于死记硬背孤立的单词，而在于仔细聆听自然的语调节奏，并每天大声跟读短句。'
    },
    ja: {
      bcp47: 'ja-JP',
      voiceRegex: /^ja\b/i,
      preferRegex: /^ja(-|_)JP/i,
      ocrCode: 'jpn',
      sample: 'おはようございます！語学の学習は単語を暗記することではなく、自然なリズムを聴いて毎日声に出して練習することが大切です。'
    },
    ko: {
      bcp47: 'ko-KR',
      voiceRegex: /^ko\b/i,
      preferRegex: /^ko(-|_)KR/i,
      ocrCode: 'kor',
      sample: '좋은 아침입니다! 언어를 배우는 것은 단어를 외우는 것이 아니라, 자연스러운 리듬을 듣고 매일 큰 소리로 따라 말하는 것입니다.'
    },
    fr: {
      bcp47: 'fr-FR',
      voiceRegex: /^fr\b/i,
      preferRegex: /^fr(-|_)FR/i,
      ocrCode: 'fra',
      sample: 'Bonjour ! Apprendre une langue ne consiste pas à mémoriser des mots isolés, mais à écouter le rythme naturel et à répéter à voix haute chaque jour.'
    },
    de: {
      bcp47: 'de-DE',
      voiceRegex: /^de\b/i,
      preferRegex: /^de(-|_)DE/i,
      ocrCode: 'deu',
      sample: 'Guten Morgen! Eine Sprache zu lernen bedeutet nicht, einzelne Wörter auswendig zu lernen, sondern dem natürlichen Rhythmus zuzuhören und täglich laut nachzusprechen.'
    },
    it: {
      bcp47: 'it-IT',
      voiceRegex: /^it\b/i,
      preferRegex: /^it(-|_)IT/i,
      ocrCode: 'ita',
      sample: 'Buongiorno! Imparare una lingua non significa memorizzare parole isolate, ma ascoltare il ritmo naturale e ripetere ad alta voce ogni giorno.'
    },
    es: {
      bcp47: 'es-ES',
      voiceRegex: /^es\b/i,
      preferRegex: /^es(-|_)(ES|MX|US)/i,
      ocrCode: 'spa',
      sample: '¡Buenos días! Aprender un idioma no se trata de memorizar palabras sueltas, sino de escuchar el ritmo natural y repetir en voz alta todos los días.'
    }
  };

  var OCR_TO_TTS_LANG = {
    eng: 'en',
    chi_sim: 'zh',
    jpn: 'ja',
    kor: 'ko',
    fra: 'fr',
    deu: 'de',
    ita: 'it',
    spa: 'es'
  };

  var ttsItems = [];
  var ttsCurrentIdx = 0;
  var ttsCurrentLoop = 1;
  var ttsIsPlaying = false;
  var ttsIsPaused = false;
  var ttsOnlyStarredMode = false;
  var ttsSelectedLang = 'en';
  var ttsSelectedVoiceURI = '';
  var ttsRunToken = 0;
  var ttsProgressTimer = null;
  var ttsSpeakStartTime = 0;
  var ttsEstimatedMs = 2000;

  var ttsVocabMap = {};
  var TTS_PERSIST_KEY = 'echoflow_tts_workspace_v1';

  function saveTtsWorkspace() {
    try {
      var area = document.getElementById('ttsInputArea');
      var payload = {
        rawText: area ? area.value : '',
        lang: ttsSelectedLang,
        voiceURI: ttsSelectedVoiceURI,
        items: ttsItems,
        vocabMap: ttsVocabMap,
        currentIdx: ttsCurrentIdx,
        onlyStarred: ttsOnlyStarredMode,
        updatedAt: Date.now()
      };
      localStorage.setItem(TTS_PERSIST_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('Save TTS workspace failed:', e);
    }
  }

  function restoreTtsWorkspace() {
    try {
      var raw = localStorage.getItem(TTS_PERSIST_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;

      if (data.lang && LANG_CONFIG[data.lang]) {
        ttsSelectedLang = data.lang;
        var langSel = document.getElementById('ttsLangSelect');
        if (langSel) langSel.value = ttsSelectedLang;
      }
      if (typeof data.voiceURI === 'string') {
        ttsSelectedVoiceURI = data.voiceURI;
      }
      populateTtsVoices();

      var area = document.getElementById('ttsInputArea');
      if (area && typeof data.rawText === 'string') {
        area.value = data.rawText;
      }
      if (Array.isArray(data.items)) {
        ttsItems = data.items;
      }
      if (data.vocabMap && typeof data.vocabMap === 'object') {
        ttsVocabMap = data.vocabMap;
      }
      if (typeof data.currentIdx === 'number' && data.currentIdx >= 0 && data.currentIdx < ttsItems.length) {
        ttsCurrentIdx = data.currentIdx;
      }
      ttsOnlyStarredMode = !!data.onlyStarred && ttsItems.some(function (it) { return !!it.starred; });

      renderTtsSentenceCards();
      updateTtsStageUI();
    } catch (e) {
      console.warn('Restore TTS workspace failed:', e);
    }
  }


  var ocrEngineLoadingPromise = null;
  var ocrLastSentenceCount = 0;
  var ocrIsRecognizing = false;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getRhythm() {
    if (typeof window.getEchoFlowRhythmConfig === 'function') {
      return window.getEchoFlowRhythmConfig();
    }
    return {
      segMaxLoops: 3,
      pauseMode: 'smart',
      playbackRate: 1.0,
      activeModeTab: 'audio'
    };
  }

  function getCurrentLangCfg() {
    return LANG_CONFIG[ttsSelectedLang] || LANG_CONFIG.en;
  }

  function getSelectedVoice() {
    if (!('speechSynthesis' in window)) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    if (ttsSelectedVoiceURI) {
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].voiceURI === ttsSelectedVoiceURI) return voices[i];
      }
    }
    var cfg = getCurrentLangCfg();
    var preferred = voices.filter(function (v) {
      return cfg.preferRegex.test(v.lang || '');
    });
    if (preferred.length > 0) {
      for (var j = 0; j < preferred.length; j++) {
        if (/natural|neural|samantha|daniel|google|aria|jenny|kyoko|yuna|thomas|anna|alice|monica/i.test(preferred[j].name || '')) {
          return preferred[j];
        }
      }
      return preferred[0];
    }
    var matched = voices.filter(function (v) {
      return cfg.voiceRegex.test(v.lang || '');
    });
    return matched.length > 0 ? matched[0] : null;
  }

  function populateTtsVoices() {
    var selectEl = document.getElementById('ttsVoiceSelect');
    if (!selectEl || !('speechSynthesis' in window)) return;

    var cfg = getCurrentLangCfg();
    var rawVoices = window.speechSynthesis.getVoices() || [];
    var langVoices = rawVoices.filter(function (v) {
      return cfg.voiceRegex.test(v.lang || '');
    });

    langVoices.sort(function (a, b) {
      var aPref = cfg.preferRegex.test(a.lang || '') ? 0 : 1;
      var bPref = cfg.preferRegex.test(b.lang || '') ? 0 : 1;
      if (aPref !== bPref) return aPref - bPref;
      return (a.name || '').localeCompare(b.name || '');
    });

    var prevVal = ttsSelectedVoiceURI;
    var optionsHtml = '<option value="">' + escapeHtml(t('ttsVoiceDefault')) + ' (' + cfg.bcp47 + ')</option>';

    for (var i = 0; i < langVoices.length; i++) {
      var v = langVoices[i];
      var selected = (prevVal && prevVal === v.voiceURI) ? ' selected' : '';
      optionsHtml += '<option value="' + escapeHtml(v.voiceURI) + '"' + selected + '>' +
        escapeHtml(v.name + ' (' + v.lang + ')') + '</option>';
    }
    selectEl.innerHTML = optionsHtml;
  }

  if ('speechSynthesis' in window) {
    populateTtsVoices();
    if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
      window.speechSynthesis.onvoiceschanged = populateTtsVoices;
    }
    setTimeout(populateTtsVoices, 400);
  }

  window.onTtsLangChange = function (langCode) {
    if (!LANG_CONFIG[langCode]) return;
    stopTtsInternal(true);
    ttsSelectedLang = langCode;
    ttsSelectedVoiceURI = '';
    populateTtsVoices();
    updateTtsStageUI();
    saveTtsWorkspace();
  };

  window.onTtsVoiceChange = function (uri) {
    ttsSelectedVoiceURI = uri || '';
    saveTtsWorkspace();
  };


  function clearTtsProgressTimer() {
    if (ttsProgressTimer) {
      cancelAnimationFrame(ttsProgressTimer);
      ttsProgressTimer = null;
    }
  }

  function stopTtsInternal(resetProgressBar) {
    ttsRunToken++;
    ttsIsPlaying = false;
    ttsIsPaused = false;
    clearTtsProgressTimer();
    if (typeof window.stopShadowing === 'function') {
      window.stopShadowing();
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
    }
    if (resetProgressBar) {
      var bar = document.getElementById('progressBar');
      if (bar) {
        bar.classList.remove('shadowing-bar');
        bar.style.width = '0%';
      }
    }
  }

  function estimateSpeechDurationSec(sentenceText, rate) {
    var txt = String(sentenceText || '').trim();
    var r = rate > 0 ? rate : 1.0;
    // 中日韩按字符数估算，拉丁语系按词数估算
    var cjkCount = (txt.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length;
    var baseSec = 1.2;
    if (cjkCount > txt.length * 0.3) {
      baseSec = Math.max(1.2, cjkCount * 0.26);
    } else {
      var words = txt.split(/\s+/).filter(Boolean).length;
      baseSec = Math.max(1.2, words * 0.42);
    }
    return baseSec / r;
  }

  function startSpeechProgressAnimation(estMs, token) {
    clearTtsProgressTimer();
    ttsSpeakStartTime = performance.now();
    ttsEstimatedMs = Math.max(600, estMs);

    var bar = document.getElementById('progressBar');
    if (bar) {
      bar.classList.remove('shadowing-bar');
      bar.style.width = '0%';
    }

    function tick(now) {
      if (token !== ttsRunToken || !ttsIsPlaying) return;
      var elapsed = now - ttsSpeakStartTime;
      var pct = Math.min(95, (elapsed / ttsEstimatedMs) * 100);
      if (bar) bar.style.width = pct + '%';
      ttsProgressTimer = requestAnimationFrame(tick);
    }
    ttsProgressTimer = requestAnimationFrame(tick);
  }

  function getPlayableTtsIndices() {
    var indices = [];
    for (var i = 0; i < ttsItems.length; i++) {
      if (!ttsOnlyStarredMode || ttsItems[i].starred) {
        indices.push(i);
      }
    }
    return indices;
  }

  function syncTtsToolbarButtons() {
    var starBtn = document.getElementById('ttsOnlyStarBtn');
    if (starBtn) {
      if (ttsOnlyStarredMode) {
        starBtn.classList.add('active-filter');
        starBtn.textContent = t('btnOnlyStarOn');
      } else {
        starBtn.classList.remove('active-filter');
        starBtn.textContent = t('btnOnlyStarOff');
      }
    }
    var vocabBtn = document.getElementById('ttsExportVocabBtn');
    if (vocabBtn) {
      var count = Object.keys(ttsVocabMap).length;
      vocabBtn.textContent = t('ttsBtnExportVocab') + ' (' + count + ')';
    }
  }

  // 支持拉丁重音字母（法/德/意/西）及韩文词块点击收词
  function renderClickableWordsHtml(sentenceText, sentIdx) {
    var wordPattern = /([A-Za-z\u00C0-\u024F]+(?:['’-][A-Za-z\u00C0-\u024F]+)*|[\uAC00-\uD7AF]{2,})/;
    var tokens = String(sentenceText || '').split(wordPattern);
    var out = '';
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (!tok) continue;
      if (wordPattern.test(tok)) {
        var norm = tok.toLowerCase();
        var isSaved = !!ttsVocabMap[norm];
        out += '<span class="tts-word' + (isSaved ? ' saved' : '') +
          '" onclick="EchoTtsOcr.toggleWordVocab(event, ' + sentIdx + ', \'' +
          tok.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + '\')">' + escapeHtml(tok) + '</span>';
      } else {
        out += escapeHtml(tok);
      }
    }
    return out;
  }

  function renderTtsSentenceCards() {
    var listEl = document.getElementById('ttsSentenceListEl');
    var countEl = document.getElementById('ttsSentenceCount');
    var playable = getPlayableTtsIndices();

    if (countEl) {
      countEl.textContent = ttsOnlyStarredMode
        ? (playable.length + '/' + ttsItems.length)
        : String(ttsItems.length);
    }
    syncTtsToolbarButtons();
    if (!listEl) return;

    if (ttsItems.length === 0) {
      listEl.innerHTML = '<div class="empty-tip">' + escapeHtml(t('ttsListEmpty')) + '</div>';
      return;
    }

    if (ttsOnlyStarredMode && playable.length === 0) {
      listEl.innerHTML = '<div class="empty-tip">' + escapeHtml(t('alertTtsNoStar')) + '</div>';
      return;
    }

    var html = [];
    for (var i = 0; i < ttsItems.length; i++) {
      if (ttsOnlyStarredMode && !ttsItems[i].starred) continue;
      var item = ttsItems[i];
      var numStr = (i + 1 < 10 ? '0' : '') + (i + 1);
      var isAct = i === ttsCurrentIdx;
      var isStar = !!item.starred;

      html.push(
        '<div class="seg-item ' + (isAct ? 'active' : '') + '" id="tts-seg-' + i + '" onclick="EchoTtsOcr.jumpToSentence(' + i + ')">' +
        '<div class="seg-left" style="align-items:flex-start;">' +
        '<span class="seg-num">' + escapeHtml(t('segLabelPrefix')) + numStr + '</span>' +
        '<span style="flex:1;min-width:0;line-height:1.6;">' + renderClickableWordsHtml(item.text, i) + '</span>' +
        '</div>' +
        '<div class="seg-actions">' +
        '<button type="button" class="star-btn ' + (isStar ? 'starred' : '') + '" title="' + escapeHtml(t('starBtnTitle')) + '" onclick="EchoTtsOcr.toggleStarSentence(event, ' + i + ')">' + (isStar ? '★' : '☆') + '</button>' +
        '<button type="button" class="eye-btn" title="' + escapeHtml(t('ttsRepeatBtnTitle')) + '" onclick="event.stopPropagation(); EchoTtsOcr.jumpToSentence(' + i + ')">🔊</button>' +
        '</div>' +
        '</div>'
      );
    }
    listEl.innerHTML = html.join('');
  }

  function highlightActiveTtsCard() {
    document.querySelectorAll('#ttsSentenceListEl .seg-item').forEach(function (el) {
      var idStr = el.id || '';
      var idx = parseInt(idStr.replace('tts-seg-', ''), 10);
      el.classList.toggle('active', idx === ttsCurrentIdx);
    });
    var activeEl = document.getElementById('tts-seg-' + ttsCurrentIdx);
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function updateTtsStageUI(customStatusKey) {
    var cfg = getRhythm();
    if (cfg.activeModeTab !== 'tts') return;

    var btn = document.getElementById('playPauseBtn');
    if (btn) {
      btn.textContent = ttsIsPlaying ? t('btnPause') : t('btnPlay');
    }

    var badge = document.getElementById('statusBadge');
    var titleEl = document.getElementById('nowPlayingTitle');
    var subEl = document.getElementById('subInfo');
    var bar = document.getElementById('progressBar');

    if (ttsItems.length === 0) {
      if (badge) {
        badge.className = 'status-badge';
        badge.textContent = t('ttsStatusReady');
      }
      if (titleEl) titleEl.textContent = t('ttsTitleEmpty');
      if (subEl) subEl.textContent = t('ttsSubEmpty');
      if (bar) {
        bar.classList.remove('shadowing-bar');
        bar.style.width = '0%';
      }
      return;
    }

    var safeIdx = Math.min(Math.max(0, ttsCurrentIdx), ttsSentencesLength() - 1);
    var maxLoops = cfg.segMaxLoops === 999 ? '∞' : String(cfg.segMaxLoops);

    if (titleEl) {
      titleEl.textContent = t('ttsTitleActiveFmt', {
        cur: safeIdx + 1,
        total: ttsItems.length
      });
    }
    if (subEl) {
      subEl.textContent = t('ttsSubActiveFmt', {
        lCur: ttsCurrentLoop,
        lMax: maxLoops,
        rate: cfg.playbackRate
      });
    }

    if (badge) {
      if (customStatusKey) {
        badge.className = 'status-badge';
        badge.textContent = t(customStatusKey);
      } else if (ttsIsPlaying) {
        badge.className = 'status-badge';
        badge.textContent = t('ttsStatusSpeaking');
      } else if (ttsIsPaused) {
        badge.className = 'status-badge';
        badge.textContent = t('ttsStatusPaused');
      } else {
        badge.className = 'status-badge';
        badge.textContent = t('ttsStatusReady');
      }
    }
  }

  function ttsSentencesLength() {
    return ttsItems.length;
  }

  function speakCurrentTtsSentence() {
    if (!('speechSynthesis' in window)) {
      alert(t('alertSpeechUnsupported'));
      return;
    }
    if (ttsItems.length === 0 || !ttsItems[ttsCurrentIdx]) return;

    if (typeof window.stopAllModesPlayback === 'function') {
      window.stopAllModesPlayback('tts');
    }
    stopTtsInternal(false);

    var token = ++ttsRunToken;
    ttsIsPlaying = true;
    ttsIsPaused = false;

    var cfg = getRhythm();
    var langCfg = getCurrentLangCfg();
    var text = ttsItems[ttsCurrentIdx].text;
    var estSec = estimateSpeechDurationSec(text, cfg.playbackRate);
    var estMs = Math.round(estSec * 1000);

    highlightActiveTtsCard();
    updateTtsStageUI('ttsStatusSpeaking');
    startSpeechProgressAnimation(estMs, token);

    var finished = false;
    var fallbackTimer = null;

    function handleUtteranceDone() {
      if (finished || token !== ttsRunToken || !ttsIsPlaying) return;
      finished = true;
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      clearTtsProgressTimer();

      var bar = document.getElementById('progressBar');
      if (bar) bar.style.width = '100%';

      var pauseMs = typeof window.computeShadowingPauseMs === 'function'
        ? window.computeShadowingPauseMs(estSec, cfg.playbackRate)
        : 0;

      if (pauseMs > 0 && typeof window.startSharedShadowingCountdown === 'function') {
        window.startSharedShadowingCountdown(pauseMs, function () {
          if (token !== ttsRunToken || !ttsIsPlaying) return;
          advanceTtsLoopState(token);
        });
      } else {
        advanceTtsLoopState(token);
      }
    }

    var utter = new SpeechSynthesisUtterance(text);
    var voice = getSelectedVoice();
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang || langCfg.bcp47;
    } else {
      utter.lang = langCfg.bcp47;
    }
    utter.rate = cfg.playbackRate || 1.0;
    utter.pitch = 1.0;

    utter.onend = handleUtteranceDone;
    utter.onerror = function () {
      handleUtteranceDone();
    };

    fallbackTimer = setTimeout(handleUtteranceDone, Math.max(2800, estMs + 2200));

    try {
      window.speechSynthesis.speak(utter);
    } catch (err) {
      console.error('TTS speak error:', err);
      handleUtteranceDone();
    }
  }

  function advanceTtsLoopState(token) {
    if (token !== ttsRunToken || !ttsIsPlaying) return;
    var cfg = getRhythm();
    var maxLoops = cfg.segMaxLoops || 3;

    if (ttsCurrentLoop < maxLoops) {
      ttsCurrentLoop++;
      speakCurrentTtsSentence();
      return;
    }

    if (ttsOnlyStarredMode) {
      var playable = getPlayableTtsIndices();
      var pos = playable.indexOf(ttsCurrentIdx);
      if (pos !== -1 && pos < playable.length - 1) {
        ttsCurrentIdx = playable[pos + 1];
        ttsCurrentLoop = 1;
        speakCurrentTtsSentence();
        return;
      }
    } else if (ttsCurrentIdx < ttsItems.length - 1) {
      ttsCurrentIdx++;
      ttsCurrentLoop = 1;
      speakCurrentTtsSentence();
      return;
    }

    stopTtsInternal(false);
    var bar = document.getElementById('progressBar');
    if (bar) bar.style.width = '100%';
    updateTtsStageUI('ttsStatusDone');
  }

    window.buildTtsSentenceCards = function () {
    var area = document.getElementById('ttsInputArea');
    var raw = area ? area.value.trim() : '';
    if (!raw) {
      alert(t('alertTtsEmpty'));
      return;
    }

    stopTtsInternal(true);
    var splitter = typeof window.splitEnglishSentences === 'function'
      ? window.splitEnglishSentences
      : function (s) { return s.split(/(?<=[.!?。！？])\s*/).filter(Boolean); };

    var rawLines = splitter(raw);
    ttsItems = rawLines.map(function (line) {
      return { text: line, starred: false };
    });
    ttsOnlyStarredMode = false;
    ttsCurrentIdx = 0;
    ttsCurrentLoop = 1;
    renderTtsSentenceCards();
    updateTtsStageUI('ttsStatusReady');
    saveTtsWorkspace();
  };


    window.toggleTtsOnlyStarred = function () {
    if (ttsItems.length === 0) return;
    if (!ttsOnlyStarredMode) {
      var hasStar = ttsItems.some(function (item) { return !!item.starred; });
      if (!hasStar) {
        alert(t('alertTtsNoStar'));
        return;
      }
      ttsOnlyStarredMode = true;
      var playable = getPlayableTtsIndices();
      if (playable.indexOf(ttsCurrentIdx) === -1 && playable.length > 0) {
        ttsCurrentIdx = playable[0];
        ttsCurrentLoop = 1;
      }
    } else {
      ttsOnlyStarredMode = false;
    }
    renderTtsSentenceCards();
    updateTtsStageUI();
    highlightActiveTtsCard();
    saveTtsWorkspace();
  };


  function triggerDownloadFile(content, filename, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  window.exportTtsNotes = function () {
    var starredLines = [];
    for (var i = 0; i < ttsItems.length; i++) {
      if (ttsItems[i].starred) {
        var numStr = (i + 1 < 10 ? '0' : '') + (i + 1);
        starredLines.push('#' + numStr + '  ' + ttsItems[i].text);
      }
    }
    var vocabKeys = Object.keys(ttsVocabMap);

    if (starredLines.length === 0 && vocabKeys.length === 0) {
      alert(t('alertTtsNoStar'));
      return;
    }

    var dateTag = new Date().toISOString().slice(0, 10);
    var parts = ['【EchoFlow Reading Notes · ' + dateTag + '】'];

    if (starredLines.length > 0) {
      parts.push('\n★ Starred Sentences (' + starredLines.length + '):\n' + starredLines.join('\n\n'));
    }
    if (vocabKeys.length > 0) {
      var vocabLines = vocabKeys.map(function (k, idx) {
        var entry = ttsVocabMap[k];
        return (idx + 1) + '. ' + entry.word + '  ——  "' + entry.sentence + '"';
      });
      parts.push('\n📚 Saved Vocabulary (' + vocabKeys.length + '):\n' + vocabLines.join('\n'));
    }

    triggerDownloadFile(
      '\uFEFF' + parts.join('\n'),
      'EchoFlow_' + dateTag + t('ttsNotesFileSuffix'),
      'text/plain;charset=utf-8'
    );
  };

  window.exportTtsVocabCsv = function () {
    var keys = Object.keys(ttsVocabMap);
    if (keys.length === 0) {
      alert(t('alertTtsNoVocab'));
      return;
    }

    var rows = ['Word,Context Sentence'];
    for (var i = 0; i < keys.length; i++) {
      var item = ttsVocabMap[keys[i]];
      var w = '"' + String(item.word || '').replace(/"/g, '""') + '"';
      var s = '"' + String(item.sentence || '').replace(/"/g, '""') + '"';
      rows.push(w + ',' + s);
    }

    var dateTag = new Date().toISOString().slice(0, 10);
    triggerDownloadFile(
      '\uFEFF' + rows.join('\r\n'),
      'EchoFlow_' + dateTag + t('ttsVocabFileSuffix'),
      'text/csv;charset=utf-8'
    );
  };

  window.pasteTextToTts = async function () {
    var area = document.getElementById('ttsInputArea');
    if (!area) return;
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        var clipText = await navigator.clipboard.readText();
        if (clipText) {
          area.value = clipText;
          window.buildTtsSentenceCards();
          return;
        }
      }
      alert(t('alertClipboardDenied'));
    } catch (e) {
      alert(t('alertClipboardDenied'));
    }
  };

  window.loadSampleTtsText = function () {
    var area = document.getElementById('ttsInputArea');
    if (!area) return;
    var cfg = getCurrentLangCfg();
    area.value = cfg.sample;
    window.buildTtsSentenceCards();
  };

  window.clearTtsInput = function () {
    stopTtsInternal(true);
    var area = document.getElementById('ttsInputArea');
    if (area) area.value = '';
    ttsItems = [];
    ttsVocabMap = {};
    ttsOnlyStarredMode = false;
    ttsCurrentIdx = 0;
    ttsCurrentLoop = 1;
    try {
      localStorage.removeItem(TTS_PERSIST_KEY);
    } catch (e) {}
    renderTtsSentenceCards();
    updateTtsStageUI();
  };


  // ==================== Tab 3: 8-Language Photo OCR ====================

    function loadTesseractLibrary() {
    if (window.Tesseract && typeof window.Tesseract.createWorker === 'function') {
      return Promise.resolve(window.Tesseract);
    }
    if (ocrEngineLoadingPromise) {
      return ocrEngineLoadingPromise;
    }

    ocrEngineLoadingPromise = new Promise(function (resolve, reject) {
      var idx = 0;
      function tryNext() {
        if (idx >= TESSERACT_CDN_LIST.length) {
          ocrEngineLoadingPromise = null;
          reject(new Error('All OCR engine sources failed'));
          return;
        }
        var script = document.createElement('script');
        script.src = TESSERACT_CDN_LIST[idx++];
        script.async = true;
        script.onload = function () {
          if (window.Tesseract) {
            resolve(window.Tesseract);
          } else {
            tryNext();
          }
        };
        script.onerror = function () {
          script.remove();
          tryNext();
        };
        document.head.appendChild(script);
      }
      tryNext();
    });

    return ocrEngineLoadingPromise;
  }


  function getSelectedOcrLangCode() {
    var sel = document.getElementById('ocrLangSelect');
    return (sel && sel.value) ? sel.value : 'eng';
  }

  function cleanOcrExtractedText(rawText, ocrLangCode) {
    if (!rawText) return '';
    var isCjk = (ocrLangCode === 'chi_sim' || ocrLangCode === 'jpn' || ocrLangCode === 'kor');
    var rawLines = String(rawText).replace(/\r\n/g, '\n').split('\n');
    var validLines = [];

    for (var i = 0; i < rawLines.length; i++) {
      var line = rawLines[i].trim();
      if (!line) {
        validLines.push('');
        continue;
      }
      if (!isCjk) {
        // 拉丁语系（英/法/德/意/西）：过滤中文汉字误识产生的低字母占比噪点行
        var letters = (line.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
        var visibleChars = line.replace(/\s+/g, '').length;
        var hasWord = /[A-Za-z\u00C0-\u024F]{2,}/.test(line);
        if (!hasWord || visibleChars === 0 || (letters / visibleChars) < 0.45) {
          continue;
        }
      }
      validLines.push(line);
    }

    var text = validLines
      .join('\n')
      .replace(/([A-Za-z\u00C0-\u024F])-\s*\n\s*([A-Za-z\u00C0-\u024F])/g, '$1$2')
      .replace(/\n{2,}/g, '__PARA_BREAK__')
      .replace(/\n+/g, isCjk ? '' : ' ')
      .replace(/__PARA_BREAK__/g, '\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.;:!?。！？，、])/g, '$1')
      .trim();

    // 去除中日文汉字/假名之间因 OCR 产生的多余空格
    if (ocrLangCode === 'chi_sim' || ocrLangCode === 'jpn') {
      text = text.replace(/([\u3040-\u30ff\u3400-\u9fff])\s+([\u3040-\u30ff\u3400-\u9fff])/g, '$1$2');
    }
    return text;
  }

    window.triggerOcrFileSelect = function () {
    var albInput = document.getElementById('ocrAlbumInput');
    var camInput = document.getElementById('ocrCameraInput');
    if (albInput) {
      albInput.click();
    } else if (camInput) {
      camInput.click();
    }
  };


  window.clearOcrImage = function () {
    ocrIsRecognizing = false;
    ocrLastSentenceCount = 0;
    var camInput = document.getElementById('ocrCameraInput');
    var albInput = document.getElementById('ocrAlbumInput');
    if (camInput) camInput.value = '';
    if (albInput) albInput.value = '';
    var previewImg = document.getElementById('ocrPreviewImg');
    if (previewImg) previewImg.removeAttribute('src');
    var previewWrap = document.getElementById('ocrPreviewWrap');
    if (previewWrap) previewWrap.style.display = 'none';
    var progressBox = document.getElementById('ocrProgressBox');
    if (progressBox) progressBox.style.display = 'none';
    var progressFill = document.getElementById('ocrProgressFill');
    if (progressFill) progressFill.style.width = '0%';
    var resultArea = document.getElementById('ocrResultArea');
    if (resultArea) resultArea.value = '';
    updateOcrStageUI();
  };

    function preprocessOcrImage(file) {
    return new Promise(function (resolve) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var maxSide = 1600;
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        if (w > maxSide || h > maxSide) {
          var scale = maxSide / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(function (blob) {
          resolve(blob || file);
        }, 'image/jpeg', 0.92);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  }


  async function processOcrImageFile(file) {
    if (!file || ocrIsRecognizing) return;
    ocrIsRecognizing = true;

    var ocrLang = getSelectedOcrLangCode();
    var previewWrap = document.getElementById('ocrPreviewWrap');
    var previewImg = document.getElementById('ocrPreviewImg');
    var progressBox = document.getElementById('ocrProgressBox');
    var progressText = document.getElementById('ocrProgressText');
    var progressFill = document.getElementById('ocrProgressFill');
    var resultArea = document.getElementById('ocrResultArea');
    var badge = document.getElementById('statusBadge');

    var imgUrl = URL.createObjectURL(file);
    if (previewImg) previewImg.src = imgUrl;
    if (previewWrap) previewWrap.style.display = 'flex';
    if (progressBox) progressBox.style.display = 'block';
    if (progressFill) progressFill.style.width = '5%';
    if (progressText) {
      progressText.textContent = t('ocrProgressLoadingEngine', { pct: 5 });
    }
    if (badge) {
      badge.className = 'status-badge';
      badge.textContent = t('ocrProgressLoadingEngine', { pct: 5 });
    }

    try {
                  var TesseractLib = await loadTesseractLibrary();
      var isLocalLang = LOCAL_OCR_LANGS.indexOf(ocrLang) !== -1;
      var supportsSimd = typeof WebAssembly === 'object' && WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));
      var resolvedCorePath = supportsSimd ? LOCAL_CORE_SIMD : LOCAL_CORE_COMPAT;

      var worker = await TesseractLib.createWorker(ocrLang, 1, {
        workerPath: LOCAL_WORKER_JS,
        corePath: resolvedCorePath,
        langPath: isLocalLang ? LOCAL_OCR_DIR : REMOTE_LANG_URL,
        workerBlobURL: true,

        logger: function (m) {

          if (!m) return;
          var pct = typeof m.progress === 'number'
            ? Math.max(5, Math.min(100, Math.round(m.progress * 100)))
            : 5;
          if (progressFill) progressFill.style.width = pct + '%';
          var statusDesc = m.status || 'loading';
          var textMsg = statusDesc + ' ... ' + pct + '%';
          if (progressText) progressText.textContent = textMsg;
          if (badge) badge.textContent = textMsg;
        }

      });

        var processedBlob = await preprocessOcrImage(file);
      
      var ret = await worker.recognize(processedBlob);

      await worker.terminate();

      var cleaned = cleanOcrExtractedText(ret && ret.data ? ret.data.text : '', ocrLang);
      if (!cleaned) {
        alert(t('alertOcrFailed'));
        if (progressBox) progressBox.style.display = 'none';
        updateOcrStageUI();
        return;
      }

      if (resultArea) resultArea.value = cleaned;

      var splitter = typeof window.splitEnglishSentences === 'function'
        ? window.splitEnglishSentences
        : function (s) { return s.split(/[.!?。！？]+/).filter(Boolean); };
      ocrLastSentenceCount = splitter(cleaned).length;

      var doneMsg = t('ocrProgressDone', { count: ocrLastSentenceCount });
      if (progressFill) progressFill.style.width = '100%';
      if (progressText) progressText.textContent = doneMsg;
      if (badge) badge.textContent = doneMsg;
    } catch (err) {
      console.error('OCR recognition failed:', err);
      alert(t('alertOcrFailed'));
      if (progressBox) progressBox.style.display = 'none';
      updateOcrStageUI();
    } finally {
      ocrIsRecognizing = false;
      URL.revokeObjectURL(imgUrl);
      var camInput = document.getElementById('ocrCameraInput');
      var albInput = document.getElementById('ocrAlbumInput');
      if (camInput) camInput.value = '';
      if (albInput) albInput.value = '';
    }
  }

  function updateOcrStageUI() {
    var cfg = getRhythm();
    if (cfg.activeModeTab !== 'ocr') return;

    var btn = document.getElementById('playPauseBtn');
    if (btn) btn.textContent = t('ocrStartShadowBtn');

    var badge = document.getElementById('statusBadge');
    var titleEl = document.getElementById('nowPlayingTitle');
    var subEl = document.getElementById('subInfo');
    var bar = document.getElementById('progressBar');

    if (badge) {
      badge.className = 'status-badge';
      badge.textContent = ocrLastSentenceCount > 0
        ? t('ocrProgressDone', { count: ocrLastSentenceCount })
        : t('ocrStatusIdle');
    }
    if (titleEl) titleEl.textContent = t('ocrTitleIdle');
    if (subEl) subEl.textContent = t('ocrSubIdle');
    if (bar) {
      bar.classList.remove('shadowing-bar');
      bar.style.width = '0%';
    }
  }

  function syncOcrLangToTts() {
    var ocrCode = getSelectedOcrLangCode();
    var targetTtsLang = OCR_TO_TTS_LANG[ocrCode] || 'en';
    var ttsLangSel = document.getElementById('ttsLangSelect');
    if (ttsLangSel && ttsLangSel.value !== targetTtsLang) {
      ttsLangSel.value = targetTtsLang;
      window.onTtsLangChange(targetTtsLang);
    }
  }

  window.startShadowingFromOcr = function () {
    var ocrArea = document.getElementById('ocrResultArea');
    var text = ocrArea ? ocrArea.value.trim() : '';
    if (!text) {
      alert(t('alertTtsEmpty'));
      return;
    }
    syncOcrLangToTts();
    var ttsArea = document.getElementById('ttsInputArea');
    if (ttsArea) ttsArea.value = text;

    if (typeof window.switchModeTab === 'function') {
      window.switchModeTab('tts');
    }
    window.buildTtsSentenceCards();
    if (ttsItems.length > 0) {
      speakCurrentTtsSentence();
    }
  };

  window.sendOcrTextToTts = function () {
    var ocrArea = document.getElementById('ocrResultArea');
    var text = ocrArea ? ocrArea.value.trim() : '';
    if (!text) {
      alert(t('alertTtsEmpty'));
      return;
    }
    syncOcrLangToTts();
    var ttsArea = document.getElementById('ttsInputArea');
    if (ttsArea) ttsArea.value = text;

    if (typeof window.switchModeTab === 'function') {
      window.switchModeTab('tts');
    }
    window.buildTtsSentenceCards();
  };

  function bindOcrEvents() {
    var ocrDrop = document.getElementById('ocrDropZone');
    var ocrCamInput = document.getElementById('ocrCameraInput');
    var ocrAlbInput = document.getElementById('ocrAlbumInput');

    if (ocrDrop) {
      ocrDrop.addEventListener('dragover', function (e) {
        e.preventDefault();
        ocrDrop.classList.add('dragover');
      });
      ocrDrop.addEventListener('dragleave', function () {
        ocrDrop.classList.remove('dragover');
      });
      ocrDrop.addEventListener('drop', function (e) {
        e.preventDefault();
        ocrDrop.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          processOcrImageFile(e.dataTransfer.files[0]);
        }
      });
    }

    var onImageSelected = function (e) {
      if (e.target.files && e.target.files[0]) {
        processOcrImageFile(e.target.files[0]);
      }
    };
    if (ocrCamInput) ocrCamInput.addEventListener('change', onImageSelected);
    if (ocrAlbInput) ocrAlbInput.addEventListener('change', onImageSelected);
  }

  function initTtsOcrPersistence() {
    bindOcrEvents();
    restoreTtsWorkspace();
    var ttsArea = document.getElementById('ttsInputArea');
    if (ttsArea) {
      ttsArea.addEventListener('input', saveTtsWorkspace);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTtsOcrPersistence);
  } else {
    initTtsOcrPersistence();
  }


  window.EchoTtsOcr = {
    stopTts: function () {
      stopTtsInternal(true);
    },
    toggleStarSentence: function (e, idx) {
      e.stopPropagation();
      if (!ttsItems[idx]) return;
      ttsItems[idx].starred = !ttsItems[idx].starred;
      if (ttsOnlyStarredMode && !ttsItems[idx].starred) {
        var playable = getPlayableTtsIndices();
        if (playable.length === 0) {
          ttsOnlyStarredMode = false;
        } else if (ttsCurrentIdx === idx) {
          ttsCurrentIdx = playable[0];
          ttsCurrentLoop = 1;
        }
      }
      renderTtsSentenceCards();
      updateTtsStageUI();
      saveTtsWorkspace();
    },
    toggleWordVocab: function (e, sentIdx, wordStr) {
      e.stopPropagation();
      var norm = String(wordStr || '').toLowerCase();
      if (!norm) return;
      if (ttsVocabMap[norm]) {
        delete ttsVocabMap[norm];
      } else {
        ttsVocabMap[norm] = {
          word: wordStr,
          sentence: (ttsItems[sentIdx] && ttsItems[sentIdx].text) ? ttsItems[sentIdx].text : ''
        };
      }
      renderTtsSentenceCards();
      saveTtsWorkspace();
    },

    togglePlay: function () {
      if (ttsItems.length === 0) {
        var area = document.getElementById('ttsInputArea');
        if (area && area.value.trim()) {
          window.buildTtsSentenceCards();
        } else {
          alert(t('alertTtsEmpty'));
          return;
        }
      }
      if (ttsIsPlaying) {
        stopTtsInternal(false);
        ttsIsPaused = true;
        updateTtsStageUI('ttsStatusPaused');
      } else {
        speakCurrentTtsSentence();
      }
    },
      jumpToSentence: function (idx) {
      if (idx < 0 || idx >= ttsItems.length) return;
      ttsCurrentIdx = idx;
      ttsCurrentLoop = 1;
      saveTtsWorkspace();
      speakCurrentTtsSentence();
    },

    prevSentence: function () {
      if (ttsItems.length === 0) return;
      if (ttsOnlyStarredMode) {
        var playable = getPlayableTtsIndices();
        var pos = playable.indexOf(ttsCurrentIdx);
        if (pos > 0) ttsCurrentIdx = playable[pos - 1];
        else if (playable.length > 0) ttsCurrentIdx = playable[0];
      } else {
        ttsCurrentIdx = Math.max(0, ttsCurrentIdx - 1);
      }
      ttsCurrentLoop = 1;
      speakCurrentTtsSentence();
    },
    nextSentence: function () {
      if (ttsItems.length === 0) return;
      if (ttsOnlyStarredMode) {
        var playable = getPlayableTtsIndices();
        var pos = playable.indexOf(ttsCurrentIdx);
        if (pos !== -1 && pos < playable.length - 1) {
          ttsCurrentIdx = playable[pos + 1];
          ttsCurrentLoop = 1;
          speakCurrentTtsSentence();
          return;
        }
      } else if (ttsCurrentIdx < ttsItems.length - 1) {
        ttsCurrentIdx++;
        ttsCurrentLoop = 1;
        speakCurrentTtsSentence();
        return;
      }
      stopTtsInternal(false);
      updateTtsStageUI('ttsStatusDone');
    },
    syncStageOnEnterTts: function () {
      renderTtsSentenceCards();
      updateTtsStageUI();
    },
    onEnterOcrTab: function () {
      updateOcrStageUI();
      loadTesseractLibrary().catch(function () {});
    },
    updateStageUI: updateTtsStageUI,
    updateOcrStageUI: updateOcrStageUI,
    onRateChanged: function () {
      updateTtsStageUI();
    },
    onLangChanged: function () {
      populateTtsVoices();
      renderTtsSentenceCards();
      var cfg = getRhythm();
      if (cfg.activeModeTab === 'tts') {
        updateTtsStageUI();
      } else if (cfg.activeModeTab === 'ocr') {
        updateOcrStageUI();
      }
    }
  };
})();
