/**
 * EchoFlow 本地永久存储与断点续播增强模块 (零服务器)
 * 自动将导入的音频文件(Blob)与切片存入 IndexedDB，并记住上次播放位置
 */
(function () {
  const DB_NAME = 'EchoFlowLocalDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'tracks';
  const PROGRESS_KEY = 'echoflow_last_progress';

  let db = null;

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
        file: track.file, // 直接存储二进制 File/Blob 对象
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

  // 2. 定时自动保存播放列表变化与断点进度
  let lastSavedJson = '';
  function startAutoSyncLoop() {
    setInterval(() => {
      if (typeof window.playlist === 'undefined' || !Array.isArray(window.playlist)) return;

      // 同步当前播放列表到本地库
      const currentIds = window.playlist.map(t => String(t.id));
      const snapshot = JSON.stringify(window.playlist.map(t => ({
        id: t.id,
        loops: t.trackLoops,
        segLen: t.segments ? t.segments.length : 0
      })));

      if (snapshot !== lastSavedJson) {
        lastSavedJson = snapshot;
        window.playlist.forEach(track => saveTrackToDB(track));

        // 清理已被用户从列表删除的旧数据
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

      // 记住上次播放位置（断点续播）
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

  // 3. 页面启动时自动恢复历史音频与上次播放进度
  async function restoreSession() {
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

      // 恢复上次播放进度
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

        // 精确定位到上次听到的句子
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
              badge.textContent = `📌 已恢复上次进度：第 ${savedProgress.segIdx + 1} 句（点击开始续播）`;
            }
          }
        }
      }
    }

    startAutoSyncLoop();
  }

  // 4. 注册 PWA 离线 Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(err => {
        console.log('SW 注册跳过(本地文件模式属正常):', err);
      });
    });
  }

  // 页面加载完成后自动执行恢复
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', restoreSession);
  } else {
    restoreSession();
  }
})();
