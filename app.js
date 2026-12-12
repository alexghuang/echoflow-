(function () {
  var t = function (key, vars) {
    if (window.EchoI18n && typeof window.EchoI18n.t === 'function') {
      return window.EchoI18n.t(key, vars);
    }
    return key;
  };

  window.playlist = [];
  window.currentTrackIdx = -1;
  window.currentTrackLoopCount = 1;
  window.currentSegIdx = 0;
  window.currentSegLoopCount = 1;

  var segMaxLoops = 3;
  var pauseMode = 'smart';
  var playbackRate = 1.0;
  var sliceMode = 'auto';
  var targetDurationSec = 15;
  var listPlayMode = 'list_loop';
  var batchLoopVal = 3;
  var onlyStarredMode = false;

  var activeModeTab = 'audio'; // 'audio' | 'tts' | 'ocr'

  var isPlaying = false;
  var isShadowingPause = false;
  var shadowTimer = null;
  var shadowStartTime = 0;
  var shadowDurationMs = 0;
  var rafId = null;
  var isScrubbing = false;
  var scrubRatio = 0;
  var wasPlayingBeforeScrub = false;

  var audioEl = document.getElementById('audioEl');
  var dropZone = document.getElementById('dropZone');
  var fileInput = document.getElementById('fileInput');

  window.getEchoFlowRhythmConfig = function () {
    return {
      segMaxLoops: segMaxLoops,
      pauseMode: pauseMode,
      playbackRate: playbackRate,
      activeModeTab: activeModeTab
    };
  };

  window.computeShadowingPauseMs = function (durationSec, rateOverride) {
    var r = typeof rateOverride === 'number' && rateOverride > 0 ? rateOverride : playbackRate;
    var dur = Math.max(0.2, Number(durationSec) || 1);
    if (pauseMode === 'smart') {
      return Math.round((dur / r) * 1.3 * 1000);
    }
    var fixedSec = parseFloat(pauseMode);
    if (!isNaN(fixedSec) && fixedSec > 0) {
      return Math.round(fixedSec * 1000);
    }
    return 0;
  };

  window.startSharedShadowingCountdown = function (durationMs, onComplete, onTick) {
    stopShadowing();
    isShadowingPause = true;
    shadowDurationMs = Math.max(100, Number(durationMs) || 1000);
    shadowStartTime = performance.now();

    var badge = document.getElementById('statusBadge');
    if (badge) badge.className = 'status-badge shadowing';
    var bar = document.getElementById('progressBar');
    if (bar) bar.classList.add('shadowing-bar');

    function tick(now) {
      if (!isShadowingPause) return;
      var elapsed = now - shadowStartTime;
      var remainSec = Math.max(0, (shadowDurationMs - elapsed) / 1000).toFixed(1);
      var pct = Math.max(0, 100 - (elapsed / shadowDurationMs) * 100);

      if (badge) {
        badge.textContent = t('statusShadowingFmt', { sec: remainSec });
      }
      if (bar) {
        bar.style.width = pct + '%';
      }
      if (typeof onTick === 'function') {
        onTick(elapsed, shadowDurationMs, remainSec, pct);
      }

      if (elapsed >= shadowDurationMs) {
        isShadowingPause = false;
        if (badge) badge.className = 'status-badge';
        if (bar) bar.classList.remove('shadowing-bar');
        if (typeof onComplete === 'function') {
          onComplete();
        }
      } else {
        shadowTimer = requestAnimationFrame(tick);
      }
    }

    shadowTimer = requestAnimationFrame(tick);
  };

  window.stopShadowing = function () {
    isShadowingPause = false;
    if (shadowTimer) {
      cancelAnimationFrame(shadowTimer);
      shadowTimer = null;
    }
    var badge = document.getElementById('statusBadge');
    if (badge) badge.className = 'status-badge';
    var bar = document.getElementById('progressBar');
    if (bar) bar.classList.remove('shadowing-bar');
  };

  function stopShadowing() {
    window.stopShadowing();
  }

  window.stopAllModesPlayback = function (exceptMode) {
    if (exceptMode !== 'audio') {
      stopAudioMode();
    }
    if (exceptMode !== 'tts' && window.EchoTtsOcr && typeof window.EchoTtsOcr.stopTts === 'function') {
      window.EchoTtsOcr.stopTts();
    }
  };

  function stopAudioMode() {
    isPlaying = false;
    if (audioEl) audioEl.pause();
    stopShadowing();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  window.switchModeTab = function (tabName) {
    var nextTab = (tabName === 'tts' || tabName === 'ocr') ? tabName : 'audio';
    if (nextTab !== activeModeTab) {
      window.stopAllModesPlayback(nextTab);
    }
    activeModeTab = nextTab;

    var tabMap = {
      audio: { btn: 'tabBtnAudio', panel: 'panelAudio' },
      tts: { btn: 'tabBtnTts', panel: 'panelTts' },
      ocr: { btn: 'tabBtnOcr', panel: 'panelOcr' }
    };

    Object.keys(tabMap).forEach(function (key) {
      var btn = document.getElementById(tabMap[key].btn);
      var panel = document.getElementById(tabMap[key].panel);
      var isAct = key === activeModeTab;
      if (btn) {
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      }
      if (panel) {
        panel.classList.toggle('active', isAct);
      }
    });

    if (activeModeTab === 'audio') {
      updateStageUI();
    } else if (activeModeTab === 'tts') {
      if (window.EchoTtsOcr && typeof window.EchoTtsOcr.syncStageOnEnterTts === 'function') {
        window.EchoTtsOcr.syncStageOnEnterTts();
      }
    } else if (activeModeTab === 'ocr') {
      if (window.EchoTtsOcr && typeof window.EchoTtsOcr.onEnterOcrTab === 'function') {
        window.EchoTtsOcr.onEnterOcrTab();
      }
    }
  };

  window.toggleTheme = function () {
    var isDark = document.body.classList.toggle('dark-theme');
    var btn = document.getElementById('themeToggleBtn');
    if (btn) btn.textContent = isDark ? '☀️' : '🌙';
    try {
      localStorage.setItem('echoflow_theme', isDark ? 'dark' : 'light');
    } catch (e) {}
  };

  (function initTheme() {
    try {
      if (localStorage.getItem('echoflow_theme') === 'dark') {
        document.body.classList.add('dark-theme');
        var btn = document.getElementById('themeToggleBtn');
        if (btn) btn.textContent = '☀️';
      }
    } catch (e) {}
  })();

  window.triggerFileSelect = function () {
    if (fileInput) fileInput.click();
  };

  if (dropZone && fileInput) {
    dropZone.addEventListener('dragover', function (e) {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', function () {
      dropZone.classList.remove('dragover');
    });
    dropZone.addEventListener('drop', function (e) {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      window.handleFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', function (e) {
      window.handleFiles(e.target.files);
    });
  }

  window.handleFiles = async function (files) {
    if (!files || files.length === 0) return;
    window.stopAllModesPlayback('audio');
    activeModeTab = 'audio';
    window.switchModeTab('audio');

    var validFiles = Array.from(files).filter(function (f) {
      return f.type.indexOf('audio') !== -1 || /\.(mp3|wav|m4a|ogg|aac|flac|webm|mp4)$/i.test(f.name);
    });

    if (validFiles.length === 0) {
      alert(t('alertInvalidAudio'));
      return;
    }

    var badge = document.getElementById('statusBadge');
    if (badge) badge.textContent = t('statusAnalyzing');

    for (var i = 0; i < validFiles.length; i++) {
      var file = validFiles[i];
      var url = URL.createObjectURL(file);
      var track = {
        id: Date.now() + Math.random(),
        name: file.name.replace(/\.[^/.]+$/, ''),
        file: file,
        url: url,
        duration: 0,
        trackLoops: 2,
        segments: []
      };
      await analyzeAudioWaveform(track, sliceMode);
      window.playlist.push(track);
    }

    window.renderPlaylist();
    if (window.currentTrackIdx === -1 && window.playlist.length > 0) {
      window.selectTrack(0, false);
    }
    if (fileInput) fileInput.value = '';
  };

  async function analyzeAudioWaveform(track, mode) {
    try {
      var arrayBuffer = await track.file.arrayBuffer();
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      var audioCtx = new AudioCtx();
      var audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
      track.duration = audioBuffer.duration;

      var defaultPeaks = [0.4, 0.7, 0.5, 0.8, 0.6, 0.9, 0.5, 0.4];

      if (mode === 'whole') {
        track.segments = [{ start: 0, end: track.duration, peaks: defaultPeaks }];
        restoreStarredForTrack(track);
        restoreTranscriptForTrack(track);
        if (audioCtx.close) audioCtx.close();
        return;
      }

      var rawData = audioBuffer.getChannelData(0);
      var sampleRate = audioBuffer.sampleRate;
      var step = Math.max(1, Math.floor(sampleRate * 0.05));
      var energies = [];
      var totalEnergy = 0;

      for (var i = 0; i < rawData.length; i += step) {
        var sum = 0;
        var count = 0;
        for (var j = 0; j < step && i + j < rawData.length; j++) {
          sum += Math.abs(rawData[i + j]);
          count++;
        }
        var avg = count > 0 ? (sum / count) : 0;
        energies.push(avg);
        totalEnergy += avg;
      }

      var meanEnergy = energies.length > 0 ? (totalEnergy / energies.length) : 0.02;

      if (mode === 'timed') {
        var segments = [];
        var segStart = 0;
        var targetSec = Math.max(3, Math.min(120, targetDurationSec));
        var tolerance = Math.min(4.0, targetSec * 0.25);

        while (segStart < track.duration) {
          var idealEnd = segStart + targetSec;
          if (idealEnd >= track.duration - 0.8) {
            segments.push({
              start: segStart,
              end: track.duration,
              peaks: generatePeaks(energies, Math.floor(segStart / 0.05), energies.length - 1)
            });
            break;
          }

          var searchStart = Math.max(segStart + 2.0, idealEnd - tolerance);
          var searchEnd = Math.min(track.duration - 0.5, idealEnd + tolerance);
          var startIdx = Math.floor(searchStart / 0.05);
          var endIdx = Math.floor(searchEnd / 0.05);

          var bestIdx = Math.floor(idealEnd / 0.05);
          var bestScore = Infinity;

          for (var idx = startIdx; idx <= endIdx && idx < energies.length; idx++) {
            var localE = ((energies[idx - 1] || energies[idx]) + energies[idx] + (energies[idx + 1] || energies[idx])) / 3;
            var distPenalty = Math.abs(idx * 0.05 - idealEnd) / tolerance;
            var score = (localE / (meanEnergy || 0.01)) + distPenalty * 0.35;
            if (score < bestScore) {
              bestScore = score;
              bestIdx = idx;
            }
          }

          var cutPoint = Math.min(track.duration, bestIdx * 0.05);
          segments.push({
            start: segStart,
            end: cutPoint,
            peaks: generatePeaks(energies, Math.floor(segStart / 0.05), Math.floor(cutPoint / 0.05))
          });
          segStart = cutPoint;
        }

        track.segments = segments.length > 0 ? segments : [{ start: 0, end: track.duration, peaks: defaultPeaks }];
        restoreStarredForTrack(track);
        restoreTranscriptForTrack(track);
        if (audioCtx.close) audioCtx.close();
        return;
      }

      var ratio = 0.28;
      var minSilenceSec = 0.40;
      var minSegSec = 1.4;

      if (mode === 'compact') {
        ratio = 0.36;
        minSilenceSec = 0.28;
        minSegSec = 1.0;
      } else if (mode === 'loose') {
        ratio = 0.20;
        minSilenceSec = 0.60;
        minSegSec = 2.2;
      }

      var silenceThreshold = Math.max(0.005, meanEnergy * ratio);
      var silSegments = [];
      var silStart = 0;
      var silenceStart = null;

      for (var k = 0; k < energies.length; k++) {
        var time = k * 0.05;
        if (energies[k] < silenceThreshold) {
          if (silenceStart === null) silenceStart = time;
        } else {
          if (silenceStart !== null) {
            var silenceDur = time - silenceStart;
            if (silenceDur >= minSilenceSec && (silenceStart - silStart) >= minSegSec) {
              var cutPt = silenceStart + Math.min(0.15, silenceDur / 2);
              silSegments.push({
                start: silStart,
                end: cutPt,
                peaks: generatePeaks(energies, Math.floor(silStart / 0.05), Math.floor(cutPt / 0.05))
              });
              silStart = cutPt;
            }
            silenceStart = null;
          }
        }
      }

      if (track.duration - silStart > 0.4) {
        silSegments.push({
          start: silStart,
          end: track.duration,
          peaks: generatePeaks(energies, Math.floor(silStart / 0.05), energies.length - 1)
        });
      } else if (silSegments.length > 0) {
        silSegments[silSegments.length - 1].end = track.duration;
      }

      track.segments = silSegments.length > 0 ? silSegments : [{ start: 0, end: track.duration, peaks: defaultPeaks }];
      restoreStarredForTrack(track);
      restoreTranscriptForTrack(track);
      if (audioCtx.close) audioCtx.close();
    } catch (err) {
      console.error('音频解析失败:', err);
      track.duration = 60;
      track.segments = [{ start: 0, end: 60, peaks: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5] }];
    }
  }

  function generatePeaks(energies, startIdx, endIdx) {
    var bars = 8;
    var peaks = [];
    var len = Math.max(1, endIdx - startIdx);
    for (var b = 0; b < bars; b++) {
      var idx = startIdx + Math.floor((b / bars) * len);
      var val = energies[idx] || 0.01;
      peaks.push(Math.min(1, Math.max(0.2, val * 8)));
    }
    return peaks;
  }

  window.stepTargetSec = async function (delta) {
    var nextVal = Math.min(120, Math.max(3, targetDurationSec + delta));
    var input = document.getElementById('targetSecInput');
    if (input) input.value = nextVal;
    await applyTargetSec(nextVal);
  };

  window.onTargetSecChange = async function (val) {
    var num = parseInt(val, 10);
    if (isNaN(num) || num < 3) num = 3;
    if (num > 120) num = 120;
    var input = document.getElementById('targetSecInput');
    if (input) input.value = num;
    await applyTargetSec(num);
  };

  async function applyTargetSec(sec) {
    targetDurationSec = sec;
    if (sliceMode === 'timed' && window.playlist.length > 0) {
      await reAnalyzeAllTracks();
    }
  }

  async function reAnalyzeAllTracks() {
    var wasPlaying = isPlaying;
    stopAll();
    var badge = document.getElementById('statusBadge');
    if (badge) badge.textContent = t('statusReSlicing');
    for (var i = 0; i < window.playlist.length; i++) {
      await analyzeAudioWaveform(window.playlist[i], sliceMode);
    }
    window.currentSegIdx = 0;
    window.currentSegLoopCount = 1;
    window.renderPlaylist();
    window.renderSegments();
    window.updateStageUI();
    if (wasPlaying) playCurrentSegment();
  }

  window.renderPlaylist = function () {
    var el = document.getElementById('playlistEl');
    var countEl = document.getElementById('trackCount');
    if (countEl) countEl.textContent = window.playlist.length;
    if (!el) return;

    if (window.playlist.length === 0) {
      el.innerHTML = '<div class="empty-tip">' + escapeHtml(t('playlistEmpty')) + '</div>';
      return;
    }

    el.innerHTML = window.playlist.map(function (trk, idx) {
      var metaText = t('trackMetaFmt', {
        dur: formatTime(trk.duration),
        count: trk.segments ? trk.segments.length : 0
      });
      return '<div class="track-item ' + (idx === window.currentTrackIdx ? 'active' : '') + '" onclick="selectTrack(' + idx + ', true)">' +
        '<div class="track-top">' +
        '<span class="track-name" title="' + escapeHtml(trk.name) + '">' + (idx + 1) + '. ' + escapeHtml(trk.name) + '</span>' +
        '<button type="button" class="track-del" onclick="removeTrack(event, ' + idx + ')">✕</button>' +
        '</div>' +
        '<div class="track-meta">' +
        '<span>' + escapeHtml(metaText) + '</span>' +
        '<div class="loop-stepper" onclick="event.stopPropagation()">' +
        '<button type="button" class="step-btn" onclick="stepTrackLoop(' + idx + ', -1)" aria-label="Decrease loops">−</button>' +
        '<input type="number" class="loop-num-input" min="1" max="99" value="' + trk.trackLoops + '" onchange="onTrackLoopInputChange(' + idx + ', this.value)" />' +
        '<button type="button" class="step-btn" onclick="stepTrackLoop(' + idx + ', 1)" aria-label="Increase loops">+</button>' +
        '</div>' +
        '</div>' +
        '</div>';
    }).join('');
  };

  window.stepTrackLoop = function (idx, delta) {
    if (!window.playlist[idx]) return;
    window.playlist[idx].trackLoops = Math.min(99, Math.max(1, window.playlist[idx].trackLoops + delta));
    window.renderPlaylist();
    window.updateStageUI();
  };

  window.onTrackLoopInputChange = function (idx, val) {
    if (!window.playlist[idx]) return;
    var num = parseInt(val, 10);
    if (isNaN(num) || num < 1) num = 1;
    if (num > 99) num = 99;
    window.playlist[idx].trackLoops = num;
    window.renderPlaylist();
    window.updateStageUI();
  };

  window.openBatchModal = function () {
    if (window.playlist.length === 0) {
      alert(t('alertNoTrackBatch'));
      return;
    }
    batchLoopVal = 3;
    var input = document.getElementById('batchNumInput');
    if (input) input.value = batchLoopVal;
    var modal = document.getElementById('batchModal');
    if (modal) modal.classList.add('show');
  };

  window.closeBatchModal = function () {
    var modal = document.getElementById('batchModal');
    if (modal) modal.classList.remove('show');
  };

  window.changeBatchVal = function (delta) {
    batchLoopVal = Math.min(99, Math.max(1, batchLoopVal + delta));
    var input = document.getElementById('batchNumInput');
    if (input) input.value = batchLoopVal;
  };

  window.onBatchInputChange = function (val) {
    var num = parseInt(val, 10);
    if (isNaN(num) || num < 1) num = 1;
    if (num > 99) num = 99;
    batchLoopVal = num;
    var input = document.getElementById('batchNumInput');
    if (input) input.value = batchLoopVal;
  };

  window.setBatchVal = function (val) {
    batchLoopVal = val;
    var input = document.getElementById('batchNumInput');
    if (input) input.value = batchLoopVal;
  };

  window.applyBatchLoop = function () {
    window.playlist.forEach(function (trk) {
      trk.trackLoops = batchLoopVal;
    });
    window.renderPlaylist();
    window.updateStageUI();
    window.closeBatchModal();
  };

  window.removeTrack = function (e, idx) {
    e.stopPropagation();
    if (!window.playlist[idx]) return;
    URL.revokeObjectURL(window.playlist[idx].url);
    window.playlist.splice(idx, 1);
    if (window.playlist.length === 0) {
      stopAll();
      window.currentTrackIdx = -1;
      window.renderPlaylist();
      window.renderSegments();
      window.updateStageUI();
      return;
    }
    if (idx === window.currentTrackIdx) {
      window.selectTrack(Math.min(idx, window.playlist.length - 1), false);
    } else if (idx < window.currentTrackIdx) {
      window.currentTrackIdx--;
    }
    window.renderPlaylist();
  };

  window.clearPlaylist = function () {
    stopAll();
    window.playlist.forEach(function (trk) { URL.revokeObjectURL(trk.url); });
    window.playlist = [];
    window.currentTrackIdx = -1;
    window.renderPlaylist();
    window.renderSegments();
    window.updateStageUI();
  };

  window.selectTrack = function (idx, autoPlay) {
    if (!window.playlist[idx]) return;
    stopShadowing();
    window.currentTrackIdx = idx;
    window.currentTrackLoopCount = 1;
    window.currentSegIdx = 0;
    window.currentSegLoopCount = 1;

    var track = window.playlist[idx];
    if (audioEl) {
      audioEl.src = track.url;
      audioEl.playbackRate = playbackRate;
    }

    window.renderPlaylist();
    window.renderSegments();
    window.updateStageUI();

    if (autoPlay) {
      window.stopAllModesPlayback('audio');
      activeModeTab = 'audio';
      window.switchModeTab('audio');
      playCurrentSegment();
    }
  };

  function getStarStorageKey(trackName) {
    return 'echoflow_stars_' + encodeURIComponent(trackName || '');
  }

  function getTextStorageKey(trackName) {
    return 'echoflow_text_' + encodeURIComponent(trackName || '');
  }

  function saveStarredForTrack(track) {
    if (!track || !track.name || !Array.isArray(track.segments)) return;
    try {
      var ranges = [];
      for (var i = 0; i < track.segments.length; i++) {
        if (track.segments[i].starred) {
          ranges.push({
            start: Number(track.segments[i].start.toFixed(2)),
            end: Number(track.segments[i].end.toFixed(2))
          });
        }
      }
      var key = getStarStorageKey(track.name);
      if (ranges.length > 0) {
        localStorage.setItem(key, JSON.stringify(ranges));
      } else {
        localStorage.removeItem(key);
      }
    } catch (e) {}
  }

  function restoreStarredForTrack(track) {
    if (!track || !track.name || !Array.isArray(track.segments)) return;
    try {
      var raw = localStorage.getItem(getStarStorageKey(track.name));
      if (!raw) return;
      var ranges = JSON.parse(raw);
      if (!Array.isArray(ranges) || ranges.length === 0) return;

      for (var i = 0; i < track.segments.length; i++) {
        var seg = track.segments[i];
        var segMid = (seg.start + seg.end) / 2;
        var matched = false;
        for (var r = 0; r < ranges.length; r++) {
          var overlaps = seg.end > ranges[r].start + 0.15 && seg.start < ranges[r].end - 0.15;
          var midInside = segMid >= ranges[r].start - 0.2 && segMid <= ranges[r].end + 0.2;
          if (overlaps || midInside) {
            matched = true;
            break;
          }
        }
        if (matched) {
          seg.starred = true;
        }
      }
    } catch (e) {}
  }

  window.splitEnglishSentences = function (rawText) {
    if (!rawText) return [];
    var cleaned = String(rawText).replace(/\r\n/g, '\n').trim();
    if (!cleaned) return [];

    var protectedText = cleaned.replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|U\.S|U\.K)\./gi, function (m) {
      return m.replace(/\./g, '__DOT__');
    });

    var lines = protectedText.split(/\n+/);
    var sentences = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var parts = line.match(/[^.!?。！？]+[.!?。！？]+["'”’)\]]*|[^.!?。！？]+$/g) || [];
      for (var j = 0; j < parts.length; j++) {
        var s = parts[j].replace(/__DOT__/g, '.').replace(/\s+/g, ' ').trim();
        if (s) sentences.push(s);
      }
    }
    return sentences;
  };

  function bindSentencesToTrack(track, sentences) {
    if (!track || !Array.isArray(track.segments)) return;
    var segCount = track.segments.length;
    for (var i = 0; i < segCount; i++) {
      track.segments[i].text = '';
    }
    if (!Array.isArray(sentences) || sentences.length === 0 || segCount === 0) return;

    var totalDur = track.duration || (track.segments[segCount - 1] && track.segments[segCount - 1].end) || 0;
    var useDurationMapping = (sliceMode === 'timed') || (sentences.length > segCount * 1.3 && totalDur > 0);

    if (useDurationMapping && totalDur > 0) {
      var totalChars = sentences.reduce(function (acc, s) { return acc + Math.max(1, s.length); }, 0);
      var cumChars = 0;
      var sentCursor = 0;

      for (var sIdx = 0; sIdx < segCount; sIdx++) {
        if (sentCursor >= sentences.length) break;
        var seg = track.segments[sIdx];
        var segRatio = Math.max(0, (seg.end - seg.start) / totalDur);
        var targetCharEnd = (sIdx === segCount - 1) ? totalChars : (cumChars + totalChars * segRatio);

        var bucket = [];
        while (sentCursor < sentences.length) {
          var sentLen = Math.max(1, sentences[sentCursor].length);
          if (sIdx === segCount - 1) {
            bucket.push(sentences[sentCursor]);
            sentCursor++;
            continue;
          }
          if (bucket.length > 0 && (cumChars + sentLen) > targetCharEnd + sentLen * 0.4) {
            break;
          }
          bucket.push(sentences[sentCursor]);
          cumChars += sentLen;
          sentCursor++;
        }
        seg.text = bucket.join(' ').trim();
      }
      return;
    }

    for (var j = 0; j < sentences.length; j++) {
      if (j < segCount) {
        track.segments[j].text = sentences[j];
      } else {
        track.segments[segCount - 1].text = (track.segments[segCount - 1].text + ' ' + sentences[j]).trim();
      }
    }
  }

  function saveTranscriptForTrack(track) {
    if (!track || !track.name) return;
    try {
      var key = getTextStorageKey(track.name);
      if (track.rawTranscript && track.rawTranscript.trim()) {
        localStorage.setItem(key, JSON.stringify({
          raw: track.rawTranscript,
          lines: track.segments.map(function (s) { return s.text || ''; })
        }));
      } else {
        localStorage.removeItem(key);
      }
    } catch (e) {}
  }

  function restoreTranscriptForTrack(track) {
    if (!track || !track.name || !Array.isArray(track.segments)) return;
    try {
      var raw = localStorage.getItem(getTextStorageKey(track.name));
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (!parsed) return;
      track.rawTranscript = parsed.raw || '';
      if (track.rawTranscript && track.rawTranscript.trim()) {
        var sentences = window.splitEnglishSentences(track.rawTranscript);
        bindSentencesToTrack(track, sentences);
      } else if (Array.isArray(parsed.lines)) {
        bindSentencesToTrack(track, parsed.lines.filter(function (x) { return !!x; }));
      }
    } catch (e) {}
  }

  window.openTextModal = function () {
    if (window.currentTrackIdx === -1 || !window.playlist[window.currentTrackIdx]) {
      alert(t('alertNoTrackSelect'));
      return;
    }
    var track = window.playlist[window.currentTrackIdx];
    var existing = track.rawTranscript || track.segments.map(function (s) { return s.text || ''; }).filter(Boolean).join('\n');
    var area = document.getElementById('transcriptInput');
    if (area) area.value = existing;
    var modal = document.getElementById('textModal');
    if (modal) modal.classList.add('show');
  };

  window.closeTextModal = function () {
    var modal = document.getElementById('textModal');
    if (modal) modal.classList.remove('show');
  };

  window.applyTrackTranscript = function () {
    if (window.currentTrackIdx === -1 || !window.playlist[window.currentTrackIdx]) return;
    var track = window.playlist[window.currentTrackIdx];
    var area = document.getElementById('transcriptInput');
    var raw = area ? (area.value || '') : '';
    track.rawTranscript = raw.trim();
    var sentences = window.splitEnglishSentences(raw);
    bindSentencesToTrack(track, sentences);
    saveTranscriptForTrack(track);
    window.renderSegments();
    window.closeTextModal();
  };

  window.clearTrackTranscript = function () {
    if (window.currentTrackIdx === -1 || !window.playlist[window.currentTrackIdx]) return;
    var track = window.playlist[window.currentTrackIdx];
    track.rawTranscript = '';
    for (var i = 0; i < track.segments.length; i++) {
      track.segments[i].text = '';
      track.segments[i].showText = false;
    }
    saveTranscriptForTrack(track);
    var area = document.getElementById('transcriptInput');
    if (area) area.value = '';
    window.renderSegments();
    window.closeTextModal();
  };

  window.toggleSegText = function (e, segIdx) {
    e.stopPropagation();
    var track = window.playlist[window.currentTrackIdx];
    if (!track || !track.segments[segIdx]) return;
    track.segments[segIdx].showText = !track.segments[segIdx].showText;
    window.renderSegments();
  };

  window.shiftSegText = function (e, segIdx, dir) {
    e.stopPropagation();
    var track = window.playlist[window.currentTrackIdx];
    if (!track || !track.segments) return;
    var segs = track.segments;
    if (dir === -1 && segIdx > 0) {
      segs[segIdx - 1].text = ((segs[segIdx - 1].text || '') + ' ' + (segs[segIdx].text || '')).trim();
      for (var i = segIdx; i < segs.length - 1; i++) {
        segs[i].text = segs[i + 1].text || '';
      }
      segs[segs.length - 1].text = '';
    } else if (dir === 1 && segIdx < segs.length - 1) {
      var tail = ((segs[segs.length - 2].text || '') + ' ' + (segs[segs.length - 1].text || '')).trim();
      for (var j = segs.length - 1; j > segIdx; j--) {
        segs[j].text = segs[j - 1].text || '';
      }
      segs[segIdx].text = '';
      segs[segs.length - 1].text = tail;
    }
    saveTranscriptForTrack(track);
    window.renderSegments();
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  window.exportStarredNotes = function () {
    if (window.currentTrackIdx === -1 || !window.playlist[window.currentTrackIdx]) {
      alert(t('alertNoTrackSelect'));
      return;
    }
    var track = window.playlist[window.currentTrackIdx];
    var starredItems = [];
    for (var i = 0; i < track.segments.length; i++) {
      var seg = track.segments[i];
      if (seg.starred) {
        var numStr = (i + 1 < 10 ? '0' : '') + (i + 1);
        var line = t('exportRowFmt', {
          start: formatTime(seg.start),
          end: formatTime(seg.end),
          num: numStr
        });
        if (seg.text && seg.text.trim()) {
          line += ' | ' + seg.text.trim();
        }
        starredItems.push(line);
      }
    }
    if (starredItems.length === 0) {
      alert(t('alertNoStarExport'));
      return;
    }
    var content = t('exportHeaderFmt', { name: track.name }) + starredItems.join('\n');
    var blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = (track.name || 'echoflow') + t('exportFileSuffix');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };

  function getPlayableSegIndices(track) {
    if (!track || !track.segments) return [];
    var indices = [];
    for (var i = 0; i < track.segments.length; i++) {
      if (!onlyStarredMode || track.segments[i].starred) {
        indices.push(i);
      }
    }
    return indices;
  }

  function syncOnlyStarBtnText() {
    var btn = document.getElementById('onlyStarBtn');
    if (!btn) return;
    if (onlyStarredMode) {
      btn.classList.add('active-filter');
      btn.textContent = t('btnOnlyStarOn');
    } else {
      btn.classList.remove('active-filter');
      btn.textContent = t('btnOnlyStarOff');
    }
  }

  window.toggleOnlyStarred = function () {
    if (window.currentTrackIdx === -1 || !window.playlist[window.currentTrackIdx]) return;
    var track = window.playlist[window.currentTrackIdx];
    if (!onlyStarredMode) {
      var hasStar = track.segments.some(function (s) { return !!s.starred; });
      if (!hasStar) {
        alert(t('alertNoStarFilter'));
        return;
      }
      onlyStarredMode = true;
      var playable = getPlayableSegIndices(track);
      if (playable.indexOf(window.currentSegIdx) === -1 && playable.length > 0) {
        window.currentSegIdx = playable[0];
        window.currentSegLoopCount = 1;
      }
    } else {
      onlyStarredMode = false;
    }
    syncOnlyStarBtnText();
    window.renderSegments();
    window.updateStageUI();
    window.highlightActiveSegment();
  };

  window.toggleStarSegment = function (e, segIdx) {
    e.stopPropagation();
    var track = window.playlist[window.currentTrackIdx];
    if (!track || !track.segments[segIdx]) return;
    track.segments[segIdx].starred = !track.segments[segIdx].starred;
    saveStarredForTrack(track);

    if (onlyStarredMode && !track.segments[segIdx].starred) {
      var playable = getPlayableSegIndices(track);
      if (playable.length === 0) {
        onlyStarredMode = false;
      } else if (window.currentSegIdx === segIdx) {
        window.currentSegIdx = playable[0];
        window.currentSegLoopCount = 1;
      }
    }
    syncOnlyStarBtnText();
    window.renderSegments();
    window.highlightActiveSegment();
  };

  window.renderSegments = function () {
    var el = document.getElementById('segmentListEl');
    var segCountEl = document.getElementById('segCount');
    if (window.currentTrackIdx === -1 || !window.playlist[window.currentTrackIdx]) {
      if (segCountEl) segCountEl.textContent = '0';
      if (el) el.innerHTML = '<div class="empty-tip">' + escapeHtml(t('segListEmpty')) + '</div>';
      return;
    }

    var segs = window.playlist[window.currentTrackIdx].segments || [];
    var playable = getPlayableSegIndices(window.playlist[window.currentTrackIdx]);
    if (segCountEl) {
      segCountEl.textContent = onlyStarredMode ? (playable.length + '/' + segs.length) : String(segs.length);
    }

    if (!el) return;
    if (onlyStarredMode && playable.length === 0) {
      el.innerHTML = '<div class="empty-tip">' + escapeHtml(t('alertNoStarFilter')) + '</div>';
      return;
    }

    var html = [];
    for (var idx = 0; idx < segs.length; idx++) {
      if (onlyStarredMode && !segs[idx].starred) continue;
      var s = segs[idx];
      var dur = (s.end - s.start).toFixed(1);
      var peaks = Array.isArray(s.peaks) ? s.peaks : [0.5, 0.7, 0.4, 0.8, 0.6, 0.5, 0.7, 0.4];
      var waveHtml = peaks.map(function (p) {
        return '<span style="height:' + Math.round(p * 16) + 'px"></span>';
      }).join('');
      var numStr = (idx + 1 < 10 ? '0' : '') + (idx + 1);
      var isStar = !!s.starred;
      var hasText = !!(s.text && s.text.trim());
      var showText = !!s.showText;

      var eyeBtnHtml = hasText
        ? '<button type="button" class="eye-btn ' + (showText ? 'active' : '') + '" title="' + escapeHtml(t('eyeBtnTitle')) + '" onclick="toggleSegText(event, ' + idx + ')">👁️</button>'
        : '';

      var textBoxHtml = (hasText && showText)
        ? '<div class="seg-text-box" onclick="event.stopPropagation()">' +
          '<div class="seg-text-content">' + escapeHtml(s.text) + '</div>' +
          '<div class="seg-shift-btns">' +
          '<button type="button" class="shift-btn" title="' + escapeHtml(t('shiftUpTitle')) + '" onclick="shiftSegText(event, ' + idx + ', -1)">↑</button>' +
          '<button type="button" class="shift-btn" title="' + escapeHtml(t('shiftDownTitle')) + '" onclick="shiftSegText(event, ' + idx + ', 1)">↓</button>' +
          '</div>' +
          '</div>'
        : '';

      html.push(
        '<div class="seg-item ' + (idx === window.currentSegIdx ? 'active' : '') + '" id="seg-' + idx + '" data-seg-idx="' + idx + '" onclick="jumpToSegment(' + idx + ')">' +
        '<div class="seg-left">' +
        '<span class="seg-num">' + escapeHtml(t('segLabelPrefix')) + numStr + '</span>' +
        '<span>' + formatTime(s.start) + ' - ' + formatTime(s.end) + ' <small style="color:var(--text-sub)">(' + dur + 's)</small></span>' +
        '</div>' +
        '<div class="seg-actions">' +
        eyeBtnHtml +
        '<button type="button" class="star-btn ' + (isStar ? 'starred' : '') + '" title="' + escapeHtml(t('starBtnTitle')) + '" onclick="toggleStarSegment(event, ' + idx + ')">' + (isStar ? '★' : '☆') + '</button>' +
        '<div class="seg-wave">' + waveHtml + '</div>' +
        '</div>' +
        textBoxHtml +
        '</div>'
      );
    }
    el.innerHTML = html.join('');
  };

  window.jumpToSegment = function (segIdx) {
    if (activeModeTab === 'tts' && window.EchoTtsOcr && typeof window.EchoTtsOcr.jumpToSentence === 'function') {
      window.EchoTtsOcr.jumpToSentence(segIdx);
      return;
    }
    window.stopAllModesPlayback('audio');
    activeModeTab = 'audio';
    window.switchModeTab('audio');
    stopShadowing();
    window.currentSegIdx = segIdx;
    window.currentSegLoopCount = 1;
    playCurrentSegment();
  };

  function playCurrentSegment() {
    if (window.currentTrackIdx === -1) return;
    var track = window.playlist[window.currentTrackIdx];
    if (!track || !track.segments) return;
    var seg = track.segments[window.currentSegIdx];
    if (!seg) return;

    stopShadowing();
    if (audioEl) {
      if (audioEl.src !== track.url) {
        audioEl.src = track.url;
      }
      audioEl.currentTime = seg.start;
      audioEl.playbackRate = playbackRate;
      audioEl.play().then(function () {
        isPlaying = true;
        window.updateStageUI();
        window.highlightActiveSegment();
        startMonitorLoop();
      }).catch(function (e) {
        console.log('等待交互播放', e);
      });
    }
  }

  window.togglePlay = function () {
    if (activeModeTab === 'tts' && window.EchoTtsOcr && typeof window.EchoTtsOcr.togglePlay === 'function') {
      window.EchoTtsOcr.togglePlay();
      return;
    }
    if (activeModeTab === 'ocr') {
      if (window.EchoTtsOcr && typeof window.EchoTtsOcr.startShadowingFromOcr === 'function') {
        window.EchoTtsOcr.startShadowingFromOcr();
      }
      return;
    }
    if (window.currentTrackIdx === -1) {
      window.triggerFileSelect();
      return;
    }
    if (isPlaying || isShadowingPause) {
      stopAll();
    } else {
      playCurrentSegment();
    }
  };

  function stopAll() {
    stopAudioMode();
    window.updateStageUI();
  }

  window.prevSegment = function () {
    if (activeModeTab === 'tts' && window.EchoTtsOcr && typeof window.EchoTtsOcr.prevSentence === 'function') {
      window.EchoTtsOcr.prevSentence();
      return;
    }
    if (window.currentTrackIdx === -1) return;
    var track = window.playlist[window.currentTrackIdx];
    if (onlyStarredMode) {
      var playable = getPlayableSegIndices(track);
      var pos = playable.indexOf(window.currentSegIdx);
      if (pos > 0) window.jumpToSegment(playable[pos - 1]);
      else if (playable.length > 0) window.jumpToSegment(playable[0]);
      return;
    }
    window.jumpToSegment(Math.max(0, window.currentSegIdx - 1));
  };

  window.nextSegment = function () {
    if (activeModeTab === 'tts' && window.EchoTtsOcr && typeof window.EchoTtsOcr.nextSentence === 'function') {
      window.EchoTtsOcr.nextSentence();
      return;
    }
    if (window.currentTrackIdx === -1) return;
    var track = window.playlist[window.currentTrackIdx];
    if (onlyStarredMode) {
      var playable = getPlayableSegIndices(track);
      var pos = playable.indexOf(window.currentSegIdx);
      if (pos !== -1 && pos < playable.length - 1) {
        window.jumpToSegment(playable[pos + 1]);
      } else {
        handleTrackEnd();
      }
      return;
    }
    if (window.currentSegIdx < track.segments.length - 1) {
      window.jumpToSegment(window.currentSegIdx + 1);
    } else {
      handleTrackEnd();
    }
  };

    function getProgressRatio(clientX) {
    var wrap = document.getElementById('progressWrap');
    if (!wrap) return 0;
    var rect = wrap.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }

  function applyScrubVisual(ratio) {
    var bar = document.getElementById('progressBar');
    if (bar) {
      bar.classList.remove('shadowing-bar');
      bar.style.width = (ratio * 100).toFixed(2) + '%';
    }
  }

    function commitScrubSeek(ratio) {
    if (activeModeTab !== 'audio' || window.currentTrackIdx === -1 || !audioEl) return;
    var track = window.playlist[window.currentTrackIdx];
    if (!track) return;

    var seg = track.segments && track.segments[window.currentSegIdx];
    var targetTime = 0;

    if (sliceMode === 'whole' && track.duration > 0) {
      targetTime = ratio * track.duration;
    } else if (seg && typeof seg.start === 'number' && typeof seg.end === 'number' && seg.end > seg.start) {
      var segSpan = seg.end - seg.start;
      // 留出一点余量，避免刚好落在句尾边缘直接触发切句或卡顿
      var safeRatio = Math.max(0, Math.min(0.985, ratio));
      targetTime = seg.start + safeRatio * segSpan;
    } else if (track.duration > 0) {
      targetTime = ratio * track.duration;
    }

    stopShadowing();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    try {
      audioEl.currentTime = targetTime;
      audioEl.playbackRate = playbackRate;
    } catch (err) {}

    if (wasPlayingBeforeScrub) {
      audioEl.play().then(function () {
        isPlaying = true;
        window.updateStageUI();
        startMonitorLoop();
      }).catch(function () {
        isPlaying = false;
        window.updateStageUI();
      });
    } else {
      isPlaying = false;
      window.updateStageUI();
    }
  }


  window.onProgressClick = function (e) {
    if (isScrubbing || activeModeTab !== 'audio' || window.currentTrackIdx === -1) return;
    wasPlayingBeforeScrub = isPlaying || isShadowingPause;
    var ratio = getProgressRatio(e.clientX);
    applyScrubVisual(ratio);
    commitScrubSeek(ratio);
  };

  (function bindProgressScrub() {
    var wrap = document.getElementById('progressWrap');
    if (!wrap) return;

    wrap.addEventListener('pointerdown', function (e) {
      if (activeModeTab !== 'audio' || window.currentTrackIdx === -1) return;
      e.preventDefault();
      isScrubbing = true;
      wasPlayingBeforeScrub = isPlaying || isShadowingPause;
      stopShadowing();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (audioEl) audioEl.pause();
      isPlaying = false;

      try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
      scrubRatio = getProgressRatio(e.clientX);
      applyScrubVisual(scrubRatio);
    });

    wrap.addEventListener('pointermove', function (e) {
      if (!isScrubbing) return;
      scrubRatio = getProgressRatio(e.clientX);
      applyScrubVisual(scrubRatio);
    });

    function endScrub(e) {
      if (!isScrubbing) return;
      isScrubbing = false;
      try {
        if (e && typeof e.pointerId === 'number') wrap.releasePointerCapture(e.pointerId);
      } catch (err) {}
      commitScrubSeek(scrubRatio);
    }

    wrap.addEventListener('pointerup', endScrub);
    wrap.addEventListener('pointercancel', endScrub);
  })();


  function startMonitorLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    function check() {
      if (!isPlaying || isShadowingPause || isScrubbing || activeModeTab !== 'audio') return;
      var track = window.playlist[window.currentTrackIdx];
      if (!track) return;
      var seg = track.segments[window.currentSegIdx];
      if (!seg || !audioEl) return;

      var cur = audioEl.currentTime;
      var segDur = Math.max(0.1, seg.end - seg.start);
      var pct = Math.min(100, Math.max(0, ((cur - seg.start) / segDur) * 100));
      var bar = document.getElementById('progressBar');
      if (bar) {
        bar.classList.remove('shadowing-bar');
        bar.style.width = pct + '%';
      }

      if (cur >= seg.end - 0.03 || audioEl.ended) {
        audioEl.pause();
        onSingleSentenceFinished(segDur);
        return;
      }
      rafId = requestAnimationFrame(check);
    }
    rafId = requestAnimationFrame(check);
  }

  function onSingleSentenceFinished(segDurSec) {
    var pauseMs = window.computeShadowingPauseMs(segDurSec, playbackRate);
    if (pauseMs > 0) {
      window.startSharedShadowingCountdown(pauseMs, function () {
        advanceLoopState();
      });
    } else {
      advanceLoopState();
    }
  }

  function advanceLoopState() {
    if (!isPlaying) return;
    var track = window.playlist[window.currentTrackIdx];
    if (!track) return;

    if (window.currentSegLoopCount < segMaxLoops) {
      window.currentSegLoopCount++;
      playCurrentSegment();
      return;
    }

    if (onlyStarredMode) {
      var playable = getPlayableSegIndices(track);
      var pos = playable.indexOf(window.currentSegIdx);
      if (pos !== -1 && pos < playable.length - 1) {
        window.currentSegIdx = playable[pos + 1];
        window.currentSegLoopCount = 1;
        playCurrentSegment();
        return;
      }
      handleTrackEnd();
      return;
    }

    if (window.currentSegIdx < track.segments.length - 1) {
      window.currentSegIdx++;
      window.currentSegLoopCount = 1;
      playCurrentSegment();
      return;
    }

    handleTrackEnd();
  }

  function handleTrackEnd() {
    var track = window.playlist[window.currentTrackIdx];
    if (!track) return;
    if (window.currentTrackLoopCount < track.trackLoops) {
      window.currentTrackLoopCount++;
      var playable = onlyStarredMode ? getPlayableSegIndices(track) : null;
      window.currentSegIdx = (onlyStarredMode && playable && playable.length > 0) ? playable[0] : 0;
      window.currentSegLoopCount = 1;
      playCurrentSegment();
      return;
    }

    if (listPlayMode === 'shuffle') {
      if (window.playlist.length === 1) {
        window.selectTrack(0, true);
      } else {
        var nextIdx = window.currentTrackIdx;
        while (nextIdx === window.currentTrackIdx) {
          nextIdx = Math.floor(Math.random() * window.playlist.length);
        }
        window.selectTrack(nextIdx, true);
      }
    } else if (listPlayMode === 'list_loop') {
      var nextLoopIdx = (window.currentTrackIdx + 1) % window.playlist.length;
      window.selectTrack(nextLoopIdx, true);
    } else {
      if (window.currentTrackIdx < window.playlist.length - 1) {
        window.selectTrack(window.currentTrackIdx + 1, true);
      } else {
        stopAll();
        var badge = document.getElementById('statusBadge');
        if (badge) badge.textContent = t('statusAllDone');
      }
    }
  }

  window.updateStageUI = function () {
    if (activeModeTab === 'tts') {
      if (window.EchoTtsOcr && typeof window.EchoTtsOcr.updateStageUI === 'function') {
        window.EchoTtsOcr.updateStageUI();
      }
      return;
    }
    if (activeModeTab === 'ocr') {
      if (window.EchoTtsOcr && typeof window.EchoTtsOcr.updateOcrStageUI === 'function') {
        window.EchoTtsOcr.updateOcrStageUI();
      }
      return;
    }

    var btn = document.getElementById('playPauseBtn');
    if (btn) {
      btn.textContent = (isPlaying || isShadowingPause) ? t('btnPause') : t('btnPlay');
    }

    var badge = document.getElementById('statusBadge');
    var titleEl = document.getElementById('nowPlayingTitle');
    var subEl = document.getElementById('subInfo');
    var bar = document.getElementById('progressBar');

    if (window.currentTrackIdx === -1 || !window.playlist[window.currentTrackIdx]) {
      if (badge) badge.textContent = t('statusWaitingAudio');
      if (titleEl) titleEl.textContent = t('titleNoAudio');
      if (subEl) subEl.textContent = t('subNoAudio');
      if (bar) bar.style.width = '0%';
      return;
    }

    var track = window.playlist[window.currentTrackIdx];
    if (titleEl) titleEl.textContent = track.name;
    var loopText = segMaxLoops === 999 ? t('loopInfText') : t('loopCountFmt', { cur: window.currentSegLoopCount, max: segMaxLoops });
    if (subEl) {
      subEl.textContent = t('stageSubFmt', {
        tCur: window.currentTrackLoopCount,
        tMax: track.trackLoops,
        sCur: window.currentSegIdx + 1,
        sMax: track.segments ? track.segments.length : 0,
        loopInfo: loopText
      });
    }

    if (!isShadowingPause && badge) {
      badge.textContent = isPlaying ? t('statusPlayingAudio') : t('statusPaused');
    }
  };

  window.highlightActiveSegment = function () {
    document.querySelectorAll('#segmentListEl .seg-item').forEach(function (el) {
      var itemIdx = parseInt(el.getAttribute('data-seg-idx'), 10);
      el.classList.toggle('active', itemIdx === window.currentSegIdx);
    });
    var activeEl = document.getElementById('seg-' + window.currentSegIdx);
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  function formatTime(sec) {
    if (!sec || isNaN(sec)) return '00:00';
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  var listModeBar = document.getElementById('listModeBar');
  if (listModeBar) {
    listModeBar.addEventListener('click', function (e) {
      var modeBtn = e.target.closest('.list-mode-btn');
      if (!modeBtn) return;
      listModeBar.querySelectorAll('.list-mode-btn').forEach(function (b) { b.classList.remove('active'); });
      modeBtn.classList.add('active');
      listPlayMode = modeBtn.getAttribute('data-mode');
    });
  }

  function bindPillGroup(groupId, callback) {
    var group = document.getElementById(groupId);
    if (!group) return;
    group.addEventListener('click', function (e) {
      var pill = e.target.closest('.pill-btn');
      if (!pill) return;
      group.querySelectorAll('.pill-btn').forEach(function (b) { b.classList.remove('active'); });
      pill.classList.add('active');
      callback(pill.getAttribute('data-val'));
    });
  }

  bindPillGroup('segLoopGroup', function (val) {
    segMaxLoops = parseInt(val, 10);
    window.currentSegLoopCount = 1;
    window.updateStageUI();
  });

  bindPillGroup('pauseGroup', function (val) {
    pauseMode = val;
  });

  bindPillGroup('speedGroup', function (val) {
    playbackRate = parseFloat(val);
    if (audioEl) audioEl.playbackRate = playbackRate;
    if (activeModeTab === 'tts' && window.EchoTtsOcr && typeof window.EchoTtsOcr.onRateChanged === 'function') {
      window.EchoTtsOcr.onRateChanged(playbackRate);
    }
    window.updateStageUI();
  });

  bindPillGroup('modeGroup', async function (val) {
    sliceMode = val;
    var secBar = document.getElementById('customSecBar');
    if (secBar) {
      if (sliceMode === 'timed') {
        secBar.classList.add('show');
      } else {
        secBar.classList.remove('show');
      }
    }

    if (window.playlist.length > 0) {
      await reAnalyzeAllTracks();
    }
  });

  window.onEchoFlowLangChanged = function () {
    syncOnlyStarBtnText();
    window.renderPlaylist();
    window.renderSegments();
    window.updateStageUI();
    if (window.EchoTtsOcr && typeof window.EchoTtsOcr.onLangChanged === 'function') {
      window.EchoTtsOcr.onLangChanged();
    }
  };
})();
