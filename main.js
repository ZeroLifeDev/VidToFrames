const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const fs = require('fs');

// Set FFmpeg paths
ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

function createWindow() {
  const win = new BrowserWindow({
    width: 900,
    height: 700,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0f172a',
      symbolColor: '#f8fafc',
      height: 32
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  win.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers

ipcMain.handle('dialog:openVideo', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'Videos', extensions: ['mp4', 'mkv', 'avi', 'mov', 'webm', 'flv', 'wmv'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });
  if (canceled) return null;
  
  const videoPath = filePaths[0];
  
  // Get video metadata
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(videoPath, (err, metadata) => {
      if (err) {
        reject(err);
        return;
      }
      
      const videoStream = metadata.streams.find(s => s.codec_type === 'video');
      let fps = 0;
      if (videoStream && videoStream.r_frame_rate) {
        const parts = videoStream.r_frame_rate.split('/');
        if (parts.length === 2) {
          fps = parseFloat(parts[0]) / parseFloat(parts[1]);
        }
      }
      
      resolve({
        path: videoPath,
        duration: metadata.format.duration,
        fps: fps,
        width: videoStream ? videoStream.width : 0,
        height: videoStream ? videoStream.height : 0
      });
    });
  });
});

ipcMain.handle('dialog:openDirectory', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openDirectory']
  });
  if (canceled) return null;
  return filePaths[0];
});

let currentCommand = null;

ipcMain.handle('extract:start', async (event, options) => {
  const { videoPath, outputDir, format, quality, mode, frameValue } = options;
  
  return new Promise((resolve, reject) => {
    const ext = format === 'png' ? 'png' : 'jpg';
    const outputPattern = path.join(outputDir, `frame_%06d.${ext}`);
    
    currentCommand = ffmpeg(videoPath);
    
    let vfFilters = [];
    
    if (mode === 'fps') {
        currentCommand.fps(parseFloat(frameValue));
    } else if (mode === 'interval') {
        vfFilters.push(`select='not(mod(n,${parseInt(frameValue)}))'`);
        currentCommand.outputOptions(['-vsync', 'vfr']);
    }
    
    if (vfFilters.length > 0) {
        currentCommand.videoFilters(vfFilters);
    }

    if (format === 'png') {
        currentCommand.outputOptions(['-vcodec', 'png', '-compression_level', '3']);
    } else {
        const qscale = Math.max(2, Math.min(31, Math.floor(31 - ((quality / 100) * 29))));
        currentCommand.outputOptions(['-qscale:v', qscale.toString()]);
    }

    currentCommand
      .on('progress', (progress) => {
        event.sender.send('extract:progress', progress);
      })
      .on('end', () => {
        currentCommand = null;
        resolve({ success: true });
      })
      .on('error', (err, stdout, stderr) => {
        console.error('Error:', err.message);
        currentCommand = null;
        reject(err.message);
      })
      .save(outputPattern);
  });
});

ipcMain.handle('extract:cancel', async () => {
    if (currentCommand) {
        currentCommand.kill('SIGKILL');
        currentCommand = null;
        return true;
    }
    return false;
});
