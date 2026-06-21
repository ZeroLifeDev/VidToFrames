const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
let ffmpegPath = require('ffmpeg-static');
let ffprobePath = require('ffprobe-static').path;

if (app.isPackaged) {
  ffmpegPath = ffmpegPath.replace('app.asar', 'app.asar.unpacked');
  ffprobePath = ffprobePath.replace('app.asar', 'app.asar.unpacked');
}

// Set FFmpeg paths
ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    backgroundColor: '#181818',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    }
  });

  win.loadFile('index.html');
  win.setMenu(null);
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
  
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(videoPath, (err, metadata) => {
      if (err) {
        reject(err.message);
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
  const { videoPath, outputDir, format, quality, mode, frameValue, resolution, timeStart, timeEnd, prefix, rotate, flipH, flipV, grayscale } = options;
  
  return new Promise((resolve, reject) => {
    let ext = format;
    if (format === 'auto') ext = 'png';
    else if (format === 'jpeg') ext = 'jpg';
    
    // Naming pattern
    const outputPattern = path.join(outputDir, `${prefix}%06d.${ext}`);
    
    currentCommand = ffmpeg(videoPath);
    
    // Timeline Settings
    if (timeStart > 0) {
        currentCommand.seekInput(timeStart);
    }
    if (timeEnd > 0 && timeEnd > timeStart) {
        currentCommand.duration(timeEnd - timeStart);
    }
    
    let vfFilters = [];
    
    // Mode Settings
    if (mode === 'fps') {
        currentCommand.fps(parseFloat(frameValue));
    } else if (mode === 'interval') {
        vfFilters.push(`select='not(mod(n,${parseInt(frameValue)}))'`);
        currentCommand.outputOptions(['-vsync', 'vfr']);
    }

    // Resolution
    if (resolution && resolution !== 'original') {
        let scaleStr = '';
        if (resolution === '4k') scaleStr = '3840:-1';
        else if (resolution === '2k') scaleStr = '2560:-1';
        else if (resolution === '1080p') scaleStr = '1920:-1';
        else if (resolution === '720p') scaleStr = '1280:-1';
        else if (resolution === '480p') scaleStr = '854:-1';
        
        if (scaleStr) {
            vfFilters.push(`scale=${scaleStr}`);
        }
    }

    // Video Tuning (eq, unsharp, grayscale)
    if (options.grayscale) {
      vfFilters.push('colorchannelmixer=.3:.59:.11:0:.3:.59:.11:0:.3:.59:.11:0');
    }
    
    // Build eq filter
    let eqFilter = `eq=contrast=${options.contrast}:brightness=${options.brightness}:saturation=${options.saturation}`;
    vfFilters.push(eqFilter);

    // Build unsharp filter if sharpen is > 0
    if (parseFloat(options.sharpen) > 0) {
      let lumaAmt = parseFloat(options.sharpen).toFixed(2);
      vfFilters.push(`unsharp=5:5:${lumaAmt}:5:5:${lumaAmt}`);
    }

    if (options.rotate !== 'none') {
      if (options.rotate === 'cw') vfFilters.push('transpose=1');
      if (options.rotate === 'ccw') vfFilters.push('transpose=2');
      if (options.rotate === '180') vfFilters.push('transpose=2,transpose=2');
    }
    if (options.flipH) vfFilters.push('hflip');
    if (options.flipV) vfFilters.push('vflip');
    
    if (vfFilters.length > 0) {
        currentCommand.videoFilters(vfFilters);
    }

    // Format & Quality settings
    let outputOpts = [];
    if (format === 'auto') {
        outputOpts.push('-vcodec', 'png', '-compression_level', '0');
    } else if (format === 'png') {
        outputOpts.push('-vcodec', 'png');
    } else if (format === 'jpeg' || format === 'jpg') {
        const qscale = Math.max(2, Math.min(31, Math.floor(31 - ((quality / 100) * 29))));
        outputOpts.push('-qscale:v', qscale.toString());
    } else if (format === 'webp') {
        outputOpts.push('-vcodec', 'libwebp', '-q:v', quality.toString());
    } else if (format === 'bmp') {
        outputOpts.push('-vcodec', 'bmp');
    } else if (format === 'tiff') {
        outputOpts.push('-vcodec', 'tiff', '-compression_algo', 'lzw');
    } else if (format === 'tga') {
        outputOpts.push('-vcodec', 'targa');
    } else if (format === 'dpx') {
        outputOpts.push('-vcodec', 'dpx');
    } else if (format === 'gif') {
        outputOpts.push('-vcodec', 'gif');
    }

    if (outputOpts.length > 0) {
        currentCommand.outputOptions(outputOpts);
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
