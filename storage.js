/**
 * EchoFlow 本地永久存储、断点续播与全站 JSON 备份恢复模块 (零服务器)
 */
(function () {
  const DB_NAME = 'EchoFlowLocalDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'tracks';
  const PROGRESS_KEY = 'echoflow_last_progress';
  const BACKUP_VERSION = '2.3';

  let db = null;

  function isZhLang() {
    if (window.EchoI18n && typeof window.EchoI18n.getLang === 'function') {
      return window.EchoI18n.getLang() === 'zh';
    }
    return (document.documentElement.lang || '').toLowerCase().indexOf('zh') === 0;
  }

  // 1. 初始化本地 IndexedDB 数据库
  function initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function (e) {
        const database = e.target.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = function (e) {
        db = e.target.result;
        resolve(db);
      };
      request.onerror = function (e) {
        console.error('本地数据库初始化失败:', e);
        reject(e);
      };
    });
  }

  // 保存单首音频(含文件本体与切片)到本地数据库
  function saveTrackToDB(track) {
    if (!db || !track || !track.file) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record = {
        id: String(track.id),
        name: track.name,
        file: track.file,
        duration: track.duration || 0,
        trackLoops: track.trackLoops || 2,
        segments: track.segments || [],
        savedAt: Date.now()
      };
      store.put(record);
    } catch (err) {
      console.warn('保存音频到本地失败:', err);
    }
  }

  // 从本地数据库读取所有已保存音频
  function loadAllTracksFromDB() {
    return new Promise((resolve) => {
      if (!db) return resolve([]);
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = function () {
          const list = req.result || [];
          list.sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0));
          resolve(list);
        };
        req.onerror = function () {
          resolve([]);
        };
      } catch (err) {
        resolve([]);
      }
    });
  }

  // 删除指定音频
  function deleteTrackFromDB(id) {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(String(id));
    } catch (e) {}
  }

  // 清空所有本地保存的音频
  function clearAllTracksFromDB() {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      localStorage.removeItem(PROGRESS_KEY);
    } catch (e) {}
  }

  // 2. 全站 JSON 备份与恢复核心逻辑
  async function exportAllBackupJson() {
    try {
      const lsData = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.indexOf('echoflow') === 0 || key.indexOf('EchoFlow') === 0)) {
          lsData[key] = localStorage.getItem(key);
        }
      }

      const dbTracks = await loadAllTracksFromDB();
      const tracksMeta = dbTracks.map(item => ({
        id: String(item.id),
        name: item.name,
        duration: item.duration || 0,
        trackLoops: item.trackLoops || 2,
        segments: item.segments || [],
        savedAt: item.savedAt || Date.now()
      }));

      const backupObj = {
        app: 'EchoFlow',
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        localStorage: lsData,
        tracksMeta: tracksMeta
      };

      const dateTag = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(backupObj, null, 2)], {
        type: 'application/json;charset=utf-8'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'EchoFlow_Backup_' + dateTag + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error('Export backup failed:', err);
      alert(isZhLang() ? '导出备份失败，请重试。' : 'Failed to export backup. Please try again.');
    }
  }

  function applyTrackMetaRestore(tracksMeta) {
    return new Promise((resolve) => {
      if (!db || !Array.isArray(tracksMeta) || tracksMeta.length === 0) {
        return resolve();
      }
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = function () {
          const existing = req.result || [];
          const metaByName = {};
          tracksMeta.forEach(m => {
            if (m && m.name) metaByName[m.name] = m;
          });
          existing.forEach(item => {
            const matched = metaByName[item.name];
            if (matched) {
              item.trackLoops = matched.trackLoops || item.trackLoops;
              item.segments = Array.isArray(matched.segments) ? matched.segments : item.segments;
              store.put(item);
            }
          });
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  function importAllBackupJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (e) {
      try {
        const parsed = JSON.parse(String(e.target.result || ''));
        if (!parsed || parsed.app !== 'EchoFlow' || typeof parsed.localStorage !== 'object') {
          alert(isZhLang()
            ? '无效的 EchoFlow 备份文件，请选择正确的 .json 备份包。'
            : 'Invalid EchoFlow backup file. Please select a valid .json backup.');
          return;
        }

        const confirmMsg = isZhLang()
          ? '确认恢复此备份吗？当前浏览器中的笔记、生词本与配置将被备份内容覆盖。'
          : 'Restore this backup? Current notes, vocabulary, and settings in this browser will be overwritten.';
        if (!confirm(confirmMsg)) return;

        Object.keys(parsed.localStorage).forEach(key => {
          if (key && (key.indexOf('echoflow') === 0 || key.indexOf('EchoFlow') === 0)) {
            localStorage.setItem(key, parsed.localStorage[key]);
          }
        });

        await applyTrackMetaRestore(parsed.tracksMeta);

        alert(isZhLang()
          ? '✅ 备份恢复成功！页面即将刷新以加载最新数据。'
          : '✅ Backup restored! Reloading page to apply your data.');
        window.location.reload();
      } catch (err) {
        console.error('Import backup failed:', err);
        alert(isZhLang()
          ? '解析备份文件失败，请确认文件未损坏。'
          : 'Failed to parse backup file. Please check that the file is not corrupted.');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function injectFooterBackupControls() {
    const footerLinks = document.querySelector('.footer-links');
    if (!footerLinks || document.getElementById('echoBackupBtn')) return;

    const wrap = document.createElement('span');
    wrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;';

    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.id = 'echoBackupBtn';
    exportBtn.className = 'btn-sec btn-mini';
    exportBtn.onclick = exportAllBackupJson;

    const importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.id = 'echoRestoreBtn';
    importBtn.className = 'btn-sec btn-mini';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.style.display = 'none';
    fileInput.onchange = function (e) {
      if (e.target.files && e.target.files[0]) {
        importAllBackupJson(e.target.files[0]);
        fileInput.value = '';
      }
    };

    importBtn.onclick = function () {
      fileInput.click();
    };

    function updateButtonLabels() {
      const zh = isZhLang();
      exportBtn.textContent = zh ? '📦 备份数据' : '📦 Backup';
      importBtn.textContent = zh ? '📥 恢复备份' : '📥 Restore';
    }

    updateButtonLabels();
    wrap.appendChild(exportBtn);
    wrap.appendChild(importBtn);
    wrap.appendChild(fileInput);

    const tipBtn = document.getElementById('footerTipBtn');
    if (tipBtn) {
      footerLinks.insertBefore(wrap, tipBtn);
    } else {
      footerLinks.appendChild(wrap);
    }

    const langToggleBtn = document.getElementById('langToggleBtn');
    if (langToggleBtn) {
      langToggleBtn.addEventListener('click', () => {
        setTimeout(updateButtonLabels, 50);
      });
    }
  }

  // 3. 定时自动保存播放列表变化与断点进度
  let lastSavedJson = '';
  function startAutoSyncLoop() {
    setInterval(() => {
      if (typeof window.playlist === 'undefined' || !Array.isArray(window.playlist)) return;

      const currentIds = window.playlist.map(t => String(t.id));
      const snapshot = JSON.stringify(window.playlist.map(t => ({
        id: t.id,
        loops: t.trackLoops,
        segLen: t.segments ? t.segments.length : 0
      })));

      if (snapshot !== lastSavedJson) {
        lastSavedJson = snapshot;
        window.playlist.forEach(track => saveTrackToDB(track));

        loadAllTracksFromDB().then(dbList => {
          dbList.forEach(item => {
            if (!currentIds.includes(String(item.id))) {
              deleteTrackFromDB(item.id);
            }
          });
        });

        if (window.playlist.length === 0) {
          clearAllTracksFromDB();
        }
      }

      if (typeof window.currentTrackIdx === 'number' && window.currentTrackIdx >= 0 && window.playlist[window.currentTrackIdx]) {
        const audioEl = document.getElementById('audioEl');
        const progressData = {
          trackId: String(window.playlist[window.currentTrackIdx].id),
          segIdx: typeof window.currentSegIdx === 'number' ? window.currentSegIdx : 0,
          trackLoopCount: typeof window.currentTrackLoopCount === 'number' ? window.currentTrackLoopCount : 1,
          segLoopCount: typeof window.currentSegLoopCount === 'number' ? window.currentSegLoopCount : 1,
          currentTime: audioEl ? audioEl.currentTime : 0
        };
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressData));
      }
    }, 1500);
  }

  // 4. 页面启动时自动恢复历史音频与上次播放进度
  async function restoreSession() {
    injectFooterBackupControls();
    await initDB();
    const savedTracks = await loadAllTracksFromDB();

    if (savedTracks.length > 0 && typeof window.playlist !== 'undefined') {
      savedTracks.forEach(item => {
        if (item.file) {
          const url = URL.createObjectURL(item.file);
          window.playlist.push({
            id: item.id,
            name: item.name,
            file: item.file,
            url: url,
            duration: item.duration,
            trackLoops: item.trackLoops,
            segments: item.segments
          });
        }
      });

      if (typeof window.renderPlaylist === 'function') {
        window.renderPlaylist();
      }

      let restoredIdx = 0;
      let savedProgress = null;
      try {
        savedProgress = JSON.parse(localStorage.getItem(PROGRESS_KEY));
      } catch (e) {}

      if (savedProgress && savedProgress.trackId) {
        const foundIdx = window.playlist.findIndex(t => String(t.id) === String(savedProgress.trackId));
        if (foundIdx !== -1) {
          restoredIdx = foundIdx;
        }
      }

      if (typeof window.selectTrack === 'function' && window.playlist.length > 0) {
        window.selectTrack(restoredIdx, false);

        if (savedProgress && typeof savedProgress.segIdx === 'number') {
          const track = window.playlist[restoredIdx];
          if (track && track.segments && track.segments[savedProgress.segIdx]) {
            window.currentSegIdx = savedProgress.segIdx;
            if (typeof window.currentTrackLoopCount !== 'undefined') {
              window.currentTrackLoopCount = savedProgress.trackLoopCount || 1;
            }
            if (typeof window.renderSegments === 'function') window.renderSegments();
            if (typeof window.highlightActiveSegment === 'function') window.highlightActiveSegment();
            if (typeof window.updateStageUI === 'function') window.updateStageUI();

            const badge = document.getElementById('statusBadge');
            if (badge) {
              badge.textContent = isZhLang()
                ? `📌 已恢复上次进度：第 ${savedProgress.segIdx + 1} 句（点击开始续播）`
                : `📌 Restored sentence #${savedProgress.segIdx + 1} (Tap Play)`;
            }
          }
        }
      }
    }

    startAutoSyncLoop();
  }

  // 5. 注册 PWA 离线 Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(err => {
        console.log('SW 注册跳过(本地文件模式属正常):', err);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', restoreSession);
  } else {
    restoreSession();
  }
})();
