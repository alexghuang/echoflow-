/**
 * EchoFlow V2.0 中英双语字典与无缝热切换引擎 (i18n.js)
 * 默认语言：EN（支持一键切换 EN / 中，并持久化至 localStorage）
 */
(function () {
  const LANG_STORAGE_KEY = 'echoflow_lang';

  const I18N_DICT = {
    en: {
      pageTitle: 'EchoFlow - Audio Shadowing, TTS & OCR Studio',
      appTitle: 'EchoFlow',
      appSubtitle: 'Audio Shadowing & Reading Studio',
      langBtnLabel: 'EN / 中',
      langBtnTitle: 'Switch Language (English / 中文)',
      themeBtnTitle: 'Toggle Light / Dark Healing Theme',

      // 三模式分段控制器
      tabAudioTitle: 'Audio',
      tabAudioSub: 'Waveform Slice',
      tabTtsTitle: 'Text TTS',
      tabTtsSub: 'Paste & Read',
      tabOcrTitle: 'Photo OCR',
      tabOcrSub: 'Scan & Read',

      // 共享跟读节奏控制区
      segLoopLabel: '🔁 Sentence Repeat',
      loop1: '1x',
      loop2: '2x',
      loop3: '3x',
      loop5: '5x',
      loopInf: 'Loop ∞',

      pauseLabel: '⏳ Shadowing Pause (Imitate)',
      pause0: '0s (None)',
      pauseSmart: 'Smart 1.3x',
      pause3: 'Fixed 3s',
      pause5: 'Fixed 5s',

      speedLabel: '⚡ Speech Rate',
      speed06: '0.6x',
      speed075: '0.75x',
      speed085: '0.85x',
      speed10: '1.0x',
      speed12: '1.2x',

      // Tab 1: 导音频专属
      uploadTitle: '📂 Tap or Drop Audio Files (Multi-select)',
      uploadDesc: 'Supports MP3 / WAV / M4A / AAC / ZIP · 100% local waveform silence slicing',
      playlistTitle: '📋 Playlist',
      batchLoopBtn: '📝 Batch Loops',
      clearPlaylistBtn: 'Clear',
      listModeLoop: '🔁 List Loop',
      listModeShuffle: '🔀 Shuffle',
      listModeOnce: '⏹ Stop After',
      playlistEmpty: 'No audio yet. Import files above to start.',

      sliceModeLabel: '✂️ Slicing Sensitivity',
      sliceAuto: 'Smart Slice',
      sliceCompact: 'Short',
      sliceLoose: 'Long',
      sliceTimed: 'Timed Smart',
      sliceWhole: 'Full Track',
      customSecHint: 'Target duration (auto-snap to pause):',

      statusWaitingAudio: 'Waiting for Audio',
      titleNoAudio: 'No Track Selected',
      subNoAudio: 'Import audio to auto-detect silence pauses and slice sentences',
      statusAnalyzing: '⏳ Analyzing audio waveform...',
      statusReSlicing: '⏳ Re-slicing sentences...',
      statusPlayingAudio: '🔊 Playing original audio...',
      statusPaused: '⏸ Paused',
      statusAllDone: '🎉 Playlist completed!',
      statusShadowingFmt: '🗣️ Your turn to shadow... {sec}s left',
      statusRestoredFmt: '📌 Restored: Sentence #{num} (Tap Play)',

      btnPrev: '⏮ Prev',
      btnPlay: '▶ Play',
      btnPause: '⏸ Pause',
      btnNext: 'Next ⏭',
      btnRhythmToggle: '⚙️ Rhythm',
      btnRhythmClose: '✕ Close',


      segListTitle: '🌊 Waveform Sentences',
      segUnit: '',
      btnPasteTranscript: '📄 Transcript',
      btnOnlyStarOff: '☆ Starred Only',
      btnOnlyStarOn: '★ Starred (On)',
      btnExportStar: '💾 Export Stars',
      segListHint: 'Tap any sentence card below to start shadowing loop',
      segListEmpty: 'Slices will appear here after importing audio',
      segLabelPrefix: 'S',
      eyeBtnTitle: 'Show / Hide Sentence Text',
      starBtnTitle: 'Star Difficult Sentence',
      shiftUpTitle: 'Merge text to previous slice',
      shiftDownTitle: 'Shift text down to next slice',
      trackMetaFmt: '{dur} · {count} slices',
      stageSubFmt: 'Track Loop {tCur}/{tMax} · Sentence {sCur}/{sMax} ({loopInfo})',
      loopInfText: 'Infinite Loop',
      loopCountFmt: 'Pass {cur}/{max}',

      // 弹窗：统一设次数 & 贴课文
      batchModalTitle: '📝 Batch Set Track Loops',
      batchModalDesc: 'Apply the same loop count to all tracks in your playlist',
      btnCancel: 'Cancel',
      btnApplyAll: 'Apply to All',
      textModalTitle: '📄 Paste Reference Transcript',
      textModalDesc: 'Hidden by default for blind listening. Tap 👁️ on any slice to peek.',
      textModalPlaceholder: 'Paste transcript here (auto-split by punctuation and saved locally by filename)...',
      btnClearText: 'Clear Text',
      btnConfirmAlign: 'Align Text',

      // Tab 2: 贴文字朗读 (Text TTS)
      ttsCardTitle: '✍️ Paste Text for Shadowing',
      ttsBtnPaste: '📋 Paste',
      ttsBtnSample: '✨ Sample',
      ttsBtnClear: 'Clear',
      ttsPlaceholder: 'Paste or type any paragraph, article, or dialogue here. Smart splitter handles Mr./Dr./U.S. safely...',
      ttsLangLabel: '🌐 Language:',
      ttsVoiceLabel: '🎙️ Native Voice:',
      ttsVoiceLoading: 'Loading system voices...',
      ttsVoiceDefault: 'System Default Voice',
      ttsGenerateBtn: '🪄 Generate Shadowing List',
      ttsBtnExportNotes: '💾 Notes',
      ttsBtnExportVocab: '📚 Vocab',
      ttsNotesFileSuffix: '_Reading_Notes.txt',
      ttsVocabFileSuffix: '_Anki_Vocab.csv',
      alertTtsNoVocab: 'Tap any word in the sentence cards above to save vocabulary first!',
      
      ttsStatusReady: 'Ready for Text Shadowing',
      
      ttsStatusSpeaking: '🔊 Reading sentence aloud...',
      ttsStatusPaused: '⏸ Paused',
      ttsStatusDone: '🎉 Text reading completed!',
      ttsTitleEmpty: 'Paste text above & tap Generate',
      ttsSubEmpty: 'Supports tap-to-read, single-sentence repeat & smart shadowing pause',
      ttsTitleActiveFmt: 'Sentence {cur} of {total}',
      ttsSubActiveFmt: 'Pass {lCur}/{lMax} · Rate {rate}x',
      ttsListTitle: '📖 Sentence Cards',
      ttsListHint: 'Tap any card to read aloud & shadow',
      ttsListEmpty: 'Generated sentences will appear here',
      ttsRepeatBtnTitle: 'Repeat this sentence',

      // Tab 3: 拍照识字朗读 (Photo OCR)
      ocrCardTitle: '📷 Capture or Upload Text Page',
      ocrDropTitle: '📸 Tap to Take Photo or Choose Image',
      ocrDropDesc: 'Textbook, novel page, menu, or screenshot · Free offline-capable Tesseract OCR',
      ocrBtnCamera: '📸 Take Photo',
      ocrBtnAlbum: '🖼️ From Album',

      ocrPreviewAlt: 'Captured page preview',
      ocrReuploadBtn: '🔄 Change Photo',
      ocrClearBtn: '🗑️ Remove',
      ocrProgressLoadingEngine: '⏳ Loading OCR engine (first time only)... {pct}%',
      ocrProgressRecognizing: '🔍 Recognizing text... {pct}%',
      ocrProgressDone: '✅ Recognition complete! {count} sentences extracted.',
      ocrResultLabel: '📝 Recognized & Cleaned Text (Editable before reading):',
      ocrResultPlaceholder: 'Extracted text will appear here. You can edit typos before starting shadowing...',
      ocrStartShadowBtn: '🎧 Read & Shadow Now',
      ocrSendToTtsBtn: '✍️ Edit in Text Tab',
      ocrStatusIdle: 'Ready to Scan Photo',
      ocrTitleIdle: 'Upload a photo with text',
      ocrSubIdle: 'Auto-extracts text and sends directly to the shadowing player',

      // 提示与告警
      alertInvalidAudio: 'Please select valid audio files (MP3, M4A, WAV, AAC, or ZIP).',
      alertNoTrackBatch: 'Please import audio files first before setting batch loops.',
      alertNoTrackSelect: 'Please import and select an audio track first.',
      alertNoStarExport: 'No starred sentences in this track yet. Tap ☆ to star difficult sentences.',
      alertNoStarFilter: 'Tap ☆ on at least one sentence first to enable Starred-Only mode.',
      alertTtsEmpty: 'Please enter or paste some text first.',
      alertClipboardDenied: 'Clipboard access blocked by browser. Please long-press the box and tap Paste.',
      alertOcrFailed: 'OCR failed to recognize text. Please ensure the image is clear, well-lit, and contains readable text.',
      alertSpeechUnsupported: 'Your browser does not support Web Speech synthesis. Please use Chrome, Edge, or Safari.',
      exportHeaderFmt: '【EchoFlow Starred Sentences】{name}\n\n',
      exportRowFmt: '[{start} - {end}] #{num}',
      exportFileSuffix: '_Starred_Sentences.txt',

    footerAboutTitle: 'About EchoFlow — Local-First Audio Shadowing & Sentence Loop Player',
    footerAboutP1: 'EchoFlow is a free, zero-backend web tool for audio shadowing and intensive listening. Import local MP3, M4A, WAV, or ZIP audio files to slice sentences by natural silence pauses, loop individual sentences, and train speaking rhythm with shadowing pause countdowns.',
    footerAboutP2: 'Switch to Text TTS or Photo OCR to read and shadow passages directly in your browser—100% local processing with no sign-up required and zero server uploads.',

      
      // 外挂插件双语适配
      urlPlaceholder: '🔗 Or paste direct audio URL (e.g. https://.../bbc.mp3)',
      urlImportBtn: 'Import URL',
      urlFetchingBtn: '⏳ Fetching...',
      zipBannerHtml: '📦 Supports <b>.ZIP archives</b> for instant batch extraction',
      cloudGuideBtn: '☁️ Cloud Drive Guide',
      proFreeBadge: '🎁 Free Full Edition'
    
    
    },

    zh: {
      pageTitle: 'EchoFlow - 声波断句与影子跟读循环神器',
      appTitle: 'EchoFlow',
      appSubtitle: '声波断句 · 文本与拍照跟读',
      langBtnLabel: '中文 / EN',
      langBtnTitle: '切换语言 (English / 中文)',
      themeBtnTitle: '切换日间暖燕麦 / 夜间深暖炭护眼主题',

      // 三模式分段控制器
      tabAudioTitle: '导音频',
      tabAudioSub: '声波自动断句',
      tabTtsTitle: '贴文字朗读',
      tabTtsSub: '文本跟读',
      tabOcrTitle: '拍照识字',
      tabOcrSub: '拍书页跟读',

      // 共享跟读节奏控制区
      segLoopLabel: '🔁 单句复读次数',
      loop1: '1遍',
      loop2: '2遍',
      loop3: '3遍',
      loop5: '5遍',
      loopInf: '无限单句',

      pauseLabel: '⏳ 句后跟读留白（开口模仿）',
      pause0: '0秒(无缝)',
      pauseSmart: '智能1.3倍',
      pause3: '固定3秒',
      pause5: '固定5秒',

      speedLabel: '⚡ 播放语速（精听连读）',
      speed06: '0.6x',
      speed075: '0.75x',
      speed085: '0.85x',
      speed10: '1.0x',
      speed12: '1.2x',

      // Tab 1: 导音频专属
      uploadTitle: '📂 点击选择或拖拽导入音频（支持多选）',
      uploadDesc: '支持 MP3 / WAV / M4A / AAC / ZIP · 100% 本地声波静音自动断句',
      playlistTitle: '📋 播放列表',
      batchLoopBtn: '📝 统一设次数',
      clearPlaylistBtn: '清空',
      listModeLoop: '🔁 列表循环',
      listModeShuffle: '🔀 随机播放',
      listModeOnce: '⏹ 播完停止',
      playlistEmpty: '暂无音频，请先在上方导入文件',

      sliceModeLabel: '✂️ 断句灵敏度',
      sliceAuto: '智能断句',
      sliceCompact: '偏短句',
      sliceLoose: '偏长句',
      sliceTimed: '定时智能断句',
      sliceWhole: '整首循环',
      customSecHint: '约每段时长(自动吸附句尾停顿)：',

      statusWaitingAudio: '等待导入音频',
      titleNoAudio: '未选择音频',
      subNoAudio: '导入后将自动分析声波静音停顿并切分单句',
      statusAnalyzing: '⏳ 正在分析音频波形断句...',
      statusReSlicing: '⏳ 正在重新切分句段...',
      statusPlayingAudio: '🔊 正在播放原声...',
      statusPaused: '⏸ 已暂停',
      statusAllDone: '🎉 全部播放列表已完成！',
      statusShadowingFmt: '🗣️ 请跟读模仿... 剩余 {sec} 秒',
      statusRestoredFmt: '📌 已恢复上次进度：第 {num} 句（点击开始续播）',

      btnPrev: '⏮ 上一句',
      btnPlay: '▶ 开始播放',
      btnPause: '⏸ 暂停',
      btnNext: '下一句 ⏭',
      btnRhythmToggle: '⚙️ 节奏设置',
      btnRhythmClose: '✕ 收起设置',


      segListTitle: '🌊 声波自动断句列表',
      segUnit: '句',
      btnPasteTranscript: '📄 贴课文',
      btnOnlyStarOff: '☆ 只练难句',
      btnOnlyStarOn: '★ 只练难句(开)',
      btnExportStar: '💾 导出难句',
      segListHint: '点击任意一句直接开始跟读循环',
      segListEmpty: '导入音频后，这里会自动生成单句切片',
      segLabelPrefix: '句 ',
      eyeBtnTitle: '偷看/隐藏本句原文',
      starBtnTitle: '收藏难句',
      shiftUpTitle: '文本整体上移一句',
      shiftDownTitle: '文本整体下移一句',
      trackMetaFmt: '{dur} · {count}句',
      stageSubFmt: '整首进度：第 {tCur}/{tMax} 遍 ｜ 当前句 {sCur}/{sMax}（{loopInfo}）',
      loopInfText: '无限循环',
      loopCountFmt: '第 {cur}/{max} 遍',

      // 弹窗：统一设次数 & 贴课文
      batchModalTitle: '📝 统一设置整首播放次数',
      batchModalDesc: '一键将播放列表中所有音频设为相同的循环遍数',
      btnCancel: '取消',
      btnApplyAll: '应用到全部',
      textModalTitle: '📄 粘贴对照课文（自动拆句挂接）',
      textModalDesc: '默认隐藏不干扰盲听，听不懂时点单句 👁️ 偷看',
      textModalPlaceholder: '在这里粘贴对应课文的原文（自动按句末标点拆句并按音频文件名本地保存）...',
      btnClearText: '清空文本',
      btnConfirmAlign: '确认对齐',

      // Tab 2: 贴文字朗读 (Text TTS)
      ttsCardTitle: '✍️ 粘贴文本进行智能分句跟读',
      ttsBtnPaste: '📋 一键粘贴',
      ttsBtnSample: '✨ 导入示例',
      ttsBtnClear: '清空',
      ttsPlaceholder: '在此粘贴或输入段落、文章或对话，系统将自动识别句末标点（智能防误切 Mr./Dr./U.S.）并生成跟读卡片...',
      ttsLangLabel: '🌐 朗读语种:',
      ttsVoiceLabel: '🎙️ 朗读音色：',
      ttsVoiceLoading: '正在加载系统语音包...',
      ttsVoiceDefault: '系统默认发音',
      ttsBtnExportNotes: '💾 导出笔记',
    ttsBtnExportVocab: '📚 生词本',
    ttsNotesFileSuffix: '_精读笔记.txt',
    ttsVocabFileSuffix: '_Anki生词表.csv',
    alertTtsNoVocab: '请先在下方句子卡片中点击不认识的单词加入生词本！',

      
      ttsGenerateBtn: '🪄 生成跟读列表',
      ttsStatusReady: '文本跟读已就绪',
      ttsStatusSpeaking: '🔊 正在朗读原句...',
      ttsStatusPaused: '⏸ 已暂停朗读',
      ttsStatusDone: '🎉 本篇文本跟读完成！',
      ttsTitleEmpty: '请在上方粘贴文本并点击“生成跟读列表”',
      ttsSubEmpty: '支持点击任意单句点读、单句复读与句后跟读留白倒计时',
      ttsTitleActiveFmt: '第 {cur} / {total} 句',
      ttsSubActiveFmt: '本句第 {lCur}/{lMax} 遍 ｜ 当前语速 {rate}x',
      ttsListTitle: '📖 智能分句跟读卡片',
      ttsListHint: '点击任意句子卡片立即朗读并跟读',
      ttsListEmpty: '生成跟读列表后，句子卡片将显示在这里',
      ttsRepeatBtnTitle: '单独复读这一句',

      // Tab 3: 拍照识字朗读 (Photo OCR)
      ocrCardTitle: '📷 拍照或相册选图识别文字',
      ocrDropTitle: '📸 点击直接拍照或从相册选择书页图片',
      ocrDropDesc: '支持课本、外刊、绘本或截图 · 首次加载后支持离线识别',
      
      ocrBtnCamera: '📸 直接拍照',
      ocrBtnAlbum: '🖼️ 相册选图',

      ocrPreviewAlt: '待识别文字图片预览',
      ocrReuploadBtn: '🔄 重新拍照 / 换图',
      ocrClearBtn: '🗑️ 删除图片',

      ocrProgressLoadingEngine: '⏳ 正在加载 OCR 识别引擎（首次需下载语言包）... {pct}%',
      ocrProgressRecognizing: '🔍 正在精准识别文字... {pct}%',
      ocrProgressDone: '✅ 识别完成！已提取 {count} 个句子。',
      ocrResultLabel: '📝 识别结果（支持直接手动微调校对后再朗读）：',
      ocrResultPlaceholder: '识别出的文本将显示在这里，如个别字母有误可直接修改后再跟读...',
      ocrStartShadowBtn: '🎧 直接生成跟读卡片',
      ocrSendToTtsBtn: '✍️ 转入文本区微调',
      ocrStatusIdle: '等待拍照或导入书页图片',
      ocrTitleIdle: '拍下书页即可自动朗读跟读',
      ocrSubIdle: '自动清洗换行噪点，无缝衔接单句点读与跟读留白节奏',

      // 提示与告警
      alertInvalidAudio: '请选择有效的音频文件（如 MP3、M4A、WAV 或 ZIP 压缩包）',
      alertNoTrackBatch: '请先导入音频文件后再统一设置次数',
      alertNoTrackSelect: '请先导入并选择音频',
      alertNoStarExport: '当前音轨还没有标星收藏的难句（点击句子右侧 ☆ 即可收藏）',
      alertNoStarFilter: '请先点击句子右侧的 ☆ 收藏至少一句难句',
      alertTtsEmpty: '请先输入或粘贴需要朗读的内容',
      alertClipboardDenied: '浏览器限制了自动读取剪贴板，请直接长按输入框选择“粘贴”',
      alertOcrFailed: '未能从图片中识别出有效文字，请确保光线充足、文字清晰后再试',
      alertSpeechUnsupported: '当前浏览器不支持系统语音朗读，建议使用 Chrome、Edge 或 Safari 浏览器',
      exportHeaderFmt: '【EchoFlow 难句复习清单】{name}\n\n',
      exportRowFmt: '[{start} - {end}] 第 {num} 句',
      exportFileSuffix: '_难句清单.txt',

    footerAboutTitle: '关于 EchoFlow · 本地优先的声波断句与影子跟读播放器',
    footerAboutP1: 'EchoFlow 是一款免费、零后端的网页端影子跟读与精听工具。导入本地 MP3、M4A、WAV 或 ZIP 音频文件后，可按静音停顿自动切分句子、单句循环复读，并通过句后跟读留白倒计时训练口语节奏。',
    footerAboutP2: '切换到“贴文字朗读”或“拍照识字”，即可直接在浏览器内朗读与跟读文本——100% 本地处理，无需注册登录，音频与图片也不会上传到服务器。',

      // 外挂插件双语适配
      urlPlaceholder: '🔗 或粘贴在线音频直链 (如 https://.../bbc.mp3)',
      urlImportBtn: '导入链接',
      urlFetchingBtn: '⏳ 获取中...',
      zipBannerHtml: '📦 支持直接导入 <b>.ZIP 压缩包</b> 自动批量解压',
      cloudGuideBtn: '☁️ 网盘导入指引',
      proFreeBadge: '🎁 免费全功能版'
    }
  };

  const siteDefaultLang =
    (window.EchoSiteConfig &&
      (window.EchoSiteConfig.defaultLang === 'en' || window.EchoSiteConfig.defaultLang === 'zh'))
      ? window.EchoSiteConfig.defaultLang
      : 'en';

  let currentLang = siteDefaultLang;
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') {
      currentLang = saved;
    }
  } catch (e) {}


  function t(key, vars) {
    const pack = I18N_DICT[currentLang] || I18N_DICT.en;
    let str = pack[key] !== undefined ? pack[key] : (I18N_DICT.en[key] || key);
    if (vars && typeof vars === 'object') {
      Object.keys(vars).forEach(function (k) {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return str;
  }

  function applyDomTranslations() {
    document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
    document.title = t('pageTitle');

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });

    document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', t(key));
    });

    const langBtn = document.getElementById('langToggleBtn');
    if (langBtn) {
      langBtn.textContent = currentLang === 'en' ? 'EN / 中' : '中 / EN';
      langBtn.setAttribute('title', t('langBtnTitle'));
    }

    // 同步更新外挂脚本动态注入的 DOM 文本
    const urlInput = document.getElementById('audioUrlInput');
    if (urlInput) urlInput.placeholder = t('urlPlaceholder');
    const urlBox = document.getElementById('urlImportBox');
    if (urlBox) {
      const urlBtn = urlBox.querySelector('button');
      if (urlBtn && !urlBtn.disabled) urlBtn.textContent = t('urlImportBtn');
    }
    const zipBar = document.getElementById('cloudGuideBar');
    if (zipBar) {
      const span = zipBar.querySelector('span');
      if (span) span.innerHTML = t('zipBannerHtml');
      const guideBtn = document.getElementById('openCloudGuideBtn');
      if (guideBtn) guideBtn.textContent = t('cloudGuideBtn');
    }
        const proBtn = document.getElementById('proStatusBtn');
    if (proBtn && (proBtn.textContent.includes('免费') || proBtn.textContent.includes('Free'))) {
      proBtn.textContent = t('proFreeBadge');
    }

    if (typeof window.syncEchoFlowFooter === 'function') {
      window.syncEchoFlowFooter();
    }
  }


  function setLanguage(lang) {
    if (lang !== 'en' && lang !== 'zh') return;
    currentLang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, currentLang);
    } catch (e) {}
    applyDomTranslations();
    if (typeof window.onEchoFlowLangChanged === 'function') {
      window.onEchoFlowLangChanged(currentLang);
    }
  }

  function toggleLanguage() {
    setLanguage(currentLang === 'en' ? 'zh' : 'en');
  }

  window.EchoI18n = {
    t: t,
    getLang: function () { return currentLang; },
    setLanguage: setLanguage,
    toggleLanguage: toggleLanguage,
    applyDomTranslations: applyDomTranslations
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      applyDomTranslations();
      setTimeout(applyDomTranslations, 350);
    });
  } else {
    applyDomTranslations();
    setTimeout(applyDomTranslations, 350);
  }

    window.toggleRhythmDrawer = function () {
    var drawer = document.getElementById('sharedRhythmDock');
    var btn = document.getElementById('rhythmToggleBtn');
    if (!drawer || !btn) return;
    var isOpen = drawer.classList.toggle('open');
    btn.classList.toggle('active', isOpen);
    btn.textContent = isOpen ? t('btnRhythmClose') : t('btnRhythmToggle');
  };

})();
