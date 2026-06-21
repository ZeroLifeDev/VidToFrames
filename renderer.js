let videoData = null;
let outputDir = null;
let tStart = 0;
let tEnd = 0;

// UI Elements
const btnSelectVideo = document.getElementById('btn-select-video');
const videoInfo = document.getElementById('video-info');
const btnSelectDir = document.getElementById('btn-select-dir');
const dirInfo = document.getElementById('dir-info');
const btnStart = document.getElementById('btn-start');
const btnCancel = document.getElementById('btn-cancel');

// Properties
const formatSelect = document.getElementById('output-format');
const qualityGroup = document.getElementById('quality-group');
const qualitySlider = document.getElementById('quality-slider');
const qualityValue = document.getElementById('quality-value');
const resolutionSelect = document.getElementById('resolution-scaling');
const modeSelect = document.getElementById('extraction-mode');
const frameValueGroup = document.getElementById('frame-value-group');
const frameValueInput = document.getElementById('frame-value-input');
const frameValueLabel = document.getElementById('frame-value-label');
const framePrefix = document.getElementById('frame-prefix');
const rotateFilter = document.getElementById('rotate-filter');
const flipH = document.getElementById('flip-h');
const flipV = document.getElementById('flip-v');
const grayscale = document.getElementById('grayscale');

// Tuning
const filterBrightness = document.getElementById('filter-brightness');
const filterContrast = document.getElementById('filter-contrast');
const filterSaturation = document.getElementById('filter-saturation');
const filterSharpen = document.getElementById('filter-sharpen');
const valBrightness = document.getElementById('val-brightness');
const valContrast = document.getElementById('val-contrast');
const valSaturation = document.getElementById('val-saturation');
const valSharpen = document.getElementById('val-sharpen');

// Sync Tuning Labels
filterBrightness.addEventListener('input', e => valBrightness.textContent = e.target.value);
filterContrast.addEventListener('input', e => valContrast.textContent = e.target.value);
filterSaturation.addEventListener('input', e => valSaturation.textContent = e.target.value);
filterSharpen.addEventListener('input', e => valSharpen.textContent = e.target.value);

// Progress
const progressContainer = document.getElementById('progress-container');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');

// Player & Timeline
const videoPlayer = document.getElementById('preview-player');
const videoPlaceholder = document.getElementById('video-placeholder');
const btnPlayPause = document.getElementById('btn-play-pause');
const timeCurrent = document.getElementById('time-current');
const timeTotal = document.getElementById('time-total');
const scrubberTrack = document.getElementById('scrubber-track');
const scrubberPlayhead = document.getElementById('scrubber-playhead');
const trimRegion = document.getElementById('trim-region');
const dimLeft = document.getElementById('dim-left');
const dimRight = document.getElementById('dim-right');
const trimLeft = document.getElementById('trim-left');
const trimRight = document.getElementById('trim-right');
const btnSetIn = document.getElementById('btn-set-in');
const btnSetOut = document.getElementById('btn-set-out');
const btnResetTrim = document.getElementById('btn-reset-trim');
const timeStartReadout = document.getElementById('time-start-readout');
const timeEndReadout = document.getElementById('time-end-readout');

// Filmstrip
const thumbGenerator = document.getElementById('thumb-generator');
const thumbCanvas = document.getElementById('thumb-canvas');
const filmstripContainer = document.getElementById('filmstrip-container');
const filmstripLoader = document.getElementById('filmstrip-loader');
const rulerCanvas = document.getElementById('timeline-ruler');

function formatTime(seconds) {
    if (isNaN(seconds)) return "00:00.0";
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    const ms = Math.floor((seconds % 1) * 10);
    return `${m}:${s}.${ms}`;
}

formatSelect.addEventListener('change', () => {
    const val = formatSelect.value;
    if (val === 'jpeg' || val === 'webp') {
        qualityGroup.classList.remove('hidden');
    } else {
        qualityGroup.classList.add('hidden');
    }
});

qualitySlider.addEventListener('input', (e) => {
    qualityValue.textContent = e.target.value;
});

modeSelect.addEventListener('change', () => {
    if (modeSelect.value === 'all') {
        frameValueGroup.classList.add('hidden');
    } else {
        frameValueGroup.classList.remove('hidden');
        if (modeSelect.value === 'fps') {
            frameValueLabel.textContent = 'Target FPS';
            frameValueInput.value = 1;
        } else if (modeSelect.value === 'interval') {
            frameValueLabel.textContent = 'Extract 1 every N frames';
            frameValueInput.value = 10;
        }
    }
});

function updateHighlight() {
    if (!videoData || !videoData.duration) return;
    const pStart = (tStart / videoData.duration) * 100;
    const pEnd = (tEnd / videoData.duration) * 100;
    
    trimRegion.style.left = `${pStart}%`;
    trimRegion.style.width = `${pEnd - pStart}%`;
    
    trimLeft.style.left = `calc(${pStart}% - 7px)`;
    trimRight.style.left = `calc(${pEnd}% - 7px)`;
    
    dimLeft.style.width = `${pStart}%`;
    dimRight.style.width = `${100 - pEnd}%`;
    
    timeStartReadout.textContent = tStart.toFixed(1);
    timeEndReadout.textContent = tEnd.toFixed(1);
}

function resetTimeline() {
    if (videoData && videoData.duration) {
        tStart = 0;
        tEnd = videoData.duration;
        updateHighlight();
    }
}

btnResetTrim.addEventListener('click', resetTimeline);

btnSetIn.addEventListener('click', () => {
    if (!videoData) return;
    let curr = videoPlayer.currentTime;
    if (curr >= tEnd) tEnd = videoData.duration;
    tStart = curr;
    updateHighlight();
});

btnSetOut.addEventListener('click', () => {
    if (!videoData) return;
    let curr = videoPlayer.currentTime;
    if (curr <= tStart) tStart = 0;
    tEnd = curr;
    updateHighlight();
});

btnPlayPause.addEventListener('click', () => {
    if (!videoData) return;
    if (videoPlayer.paused) {
        videoPlayer.play();
        btnPlayPause.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
                <rect x="6" y="4" width="4" height="16"></rect>
                <rect x="14" y="4" width="4" height="16"></rect>
            </svg>`;
    } else {
        videoPlayer.pause();
        btnPlayPause.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
                <polygon points="5,3 19,12 5,21"></polygon>
            </svg>`;
    }
});

// Spacebar to Play/Pause
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        // Ignore if user is typing in an input box
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        e.preventDefault();
        btnPlayPause.click();
    }
});

// Smooth Playhead Animation while playing
let isPlayingAnim = false;
function playheadLoop() {
    if (!videoPlayer.paused && videoData && videoData.duration) {
        const pct = (videoPlayer.currentTime / videoData.duration) * 100;
        scrubberPlayhead.style.left = `${pct}%`;
        timeCurrent.textContent = formatTime(videoPlayer.currentTime);
        requestAnimationFrame(playheadLoop);
    } else {
        isPlayingAnim = false;
    }
}

videoPlayer.addEventListener('play', () => {
    btnPlayPause.style.display = 'block';
    if (!isPlayingAnim) {
        isPlayingAnim = true;
        playheadLoop();
    }
});

videoPlayer.addEventListener('pause', () => {
    // If paused via seek, update once
    if (!isPlayingAnim && videoData) {
        const pct = (videoPlayer.currentTime / videoData.duration) * 100;
        scrubberPlayhead.style.left = `${pct}%`;
        timeCurrent.textContent = formatTime(videoPlayer.currentTime);
    }
});

// Direct, smooth scrubbing
let lastVideoSeekTime = 0;
let isVideoSeeking = false;

videoPlayer.addEventListener('seeked', () => {
    isVideoSeeking = false;
});

[rulerCanvas, scrubberPlayhead].forEach(el => {
    el.addEventListener('mousedown', (e) => {
    if (!videoData || !videoData.duration) return;

    const seek = (e) => {
        const rect = scrubberTrack.getBoundingClientRect();
        let pct = (e.clientX - rect.left) / rect.width;
        if(pct < 0) pct = 0;
        if(pct > 1) pct = 1;
        
        // Update UI instantly
        scrubberPlayhead.style.left = `${pct * 100}%`;
        const targetTime = pct * videoData.duration;
        timeCurrent.textContent = formatTime(targetTime);
        
        // Throttle video decoder seeking so it actually renders frames WHILE moving
        const now = Date.now();
        if (!isVideoSeeking && now - lastVideoSeekTime > 40) { // ~25 FPS sync limit + decode lock
            isVideoSeeking = true;
            videoPlayer.currentTime = targetTime;
            lastVideoSeekTime = now;
        }
    };
    
    // Seek instantly on click down
    isVideoSeeking = true;
    videoPlayer.currentTime = Math.max(0, Math.min(1, (e.clientX - scrubberTrack.getBoundingClientRect().left) / scrubberTrack.clientWidth)) * videoData.duration;
    seek(e);
    
    const onMouseMove = (e) => seek(e);
    const onMouseUp = (e) => {
        // Final precise seek when letting go
        const rect = scrubberTrack.getBoundingClientRect();
        let pct = (e.clientX - rect.left) / rect.width;
        if(pct < 0) pct = 0;
        if(pct > 1) pct = 1;
        videoPlayer.currentTime = pct * videoData.duration;
        
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    });
});

// Handle Dragging
function setupTrimHandle(handle, isLeft) {
    handle.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (!videoData || !videoData.duration) return;
        
        const onMouseMove = (e) => {
            const rect = scrubberTrack.getBoundingClientRect();
            let pct = (e.clientX - rect.left) / rect.width;
            if(pct < 0) pct = 0;
            if(pct > 1) pct = 1;
            let time = pct * videoData.duration;

            if (isLeft) {
                if (time >= tEnd) time = tEnd - 0.1;
                tStart = time;
            } else {
                if (time <= tStart) time = tStart + 0.1;
                tEnd = time;
            }
            updateHighlight();
        };

        const onMouseUp = () => {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    });
}
setupTrimHandle(trimLeft, true);
setupTrimHandle(trimRight, false);

// Timecode Ruler
function drawRuler(duration) {
    if (!duration || duration <= 0) return;
    const ctx = rulerCanvas.getContext('2d');
    const width = rulerCanvas.clientWidth;
    const height = rulerCanvas.clientHeight;
    
    // Set actual canvas size to match layout
    rulerCanvas.width = width;
    rulerCanvas.height = height;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#6b7280'; // text-tertiary
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    // Decide tick intervals based on duration
    let majorInterval = 10; // seconds
    if (duration < 10) majorInterval = 1;
    else if (duration < 60) majorInterval = 5;
    else if (duration > 300) majorInterval = 30;

    for (let t = 0; t <= duration; t += majorInterval) {
        const x = (t / duration) * width;
        
        // Draw tick
        ctx.fillRect(x, height - 6, 1, 6);
        
        // Draw text
        const m = Math.floor(t / 60);
        const s = Math.floor(t % 60).toString().padStart(2, '0');
        ctx.fillText(`${m}:${s}`, x, height - 8);
    }
}

// Filmstrip Generation Engine
async function generateFilmstrip(fileUrl, duration) {
    filmstripLoader.classList.remove('hidden');
    filmstripContainer.innerHTML = '';
    
    thumbGenerator.src = fileUrl;
    
    // Dynamic high-density thumbnail count
    const trackWidth = scrubberTrack.clientWidth;
    const THUMB_COUNT = Math.max(10, Math.floor(trackWidth / 80)); // 80px per thumb approx
    const interval = duration / THUMB_COUNT;
    
    // Draw ruler
    drawRuler(duration);
    
    // Handle window resize for ruler
    window.addEventListener('resize', () => drawRuler(duration));
    
    return new Promise((resolve) => {
        thumbGenerator.addEventListener('loadeddata', async () => {
            thumbCanvas.width = 160; 
            thumbCanvas.height = 90;
            const ctx = thumbCanvas.getContext('2d', { alpha: false });
            
            for (let i = 0; i < THUMB_COUNT; i++) {
                let targetTime = (i * interval) + (interval / 2); // Center of chunk
                await new Promise((resSeek) => {
                    thumbGenerator.onseeked = () => {
                        // Wait one animation frame to ensure the browser has painted the decoded frame
                        requestAnimationFrame(() => {
                            ctx.drawImage(thumbGenerator, 0, 0, thumbCanvas.width, thumbCanvas.height);
                            const img = document.createElement('img');
                            img.src = thumbCanvas.toDataURL('image/jpeg', 0.6);
                            filmstripContainer.appendChild(img);
                            
                            // Let main thread breathe (lazy loading)
                            setTimeout(resSeek, 30);
                        });
                    };
                    thumbGenerator.currentTime = targetTime;
                });
            }
            filmstripLoader.classList.add('hidden');
            resolve();
        }, { once: true });
    });
}

function checkReady() {
    if (videoData && outputDir) {
        btnStart.disabled = false;
    } else {
        btnStart.disabled = true;
    }
}

btnSelectVideo.addEventListener('click', async () => {
    const result = await window.api.openVideo();
    if (result) {
        videoData = result;
        document.getElementById('info-path').textContent = result.path;
        document.getElementById('info-path').title = result.path;
        document.getElementById('info-res').textContent = `${result.width}x${result.height}`;
        document.getElementById('info-fps').textContent = result.fps ? result.fps.toFixed(2) : 'Unknown';
        document.getElementById('info-duration').textContent = result.duration ? result.duration.toFixed(2) + 's' : 'Unknown';
        
        videoInfo.classList.remove('hidden');
        
        const fileUrl = 'file:///' + result.path.replace(/\\/g, '/');
        videoPlayer.src = fileUrl;
        videoPlayer.classList.remove('hidden');
        videoPlaceholder.classList.add('hidden');
        
        timeTotal.textContent = formatTime(result.duration);
        
        resetTimeline();
        checkReady();

        // Kick off hardware-accelerated filmstrip generation lazily in background
        generateFilmstrip(fileUrl, result.duration);
    }
});

btnSelectDir.addEventListener('click', async () => {
    const dir = await window.api.openDirectory();
    if (dir) {
        outputDir = dir;
        document.getElementById('info-dir').textContent = dir;
        document.getElementById('info-dir').title = dir;
        dirInfo.classList.remove('hidden');
        checkReady();
    }
});

btnStart.addEventListener('click', async () => {
    if (tStart >= tEnd && videoData.duration) {
        alert("Start time must be less than end time.");
        return;
    }

    const options = {
        videoPath: videoData.path,
        outputDir: outputDir,
        format: formatSelect.value,
        quality: parseInt(qualitySlider.value, 10),
        resolution: resolutionSelect.value,
        mode: modeSelect.value,
        frameValue: frameValueInput.value,
        timeStart: tStart,
        timeEnd: tEnd,
        prefix: framePrefix.value || 'frame_',
        rotate: rotateFilter.value,
        flipH: flipH.checked,
        flipV: flipV.checked,
        grayscale: grayscale.checked,
        // New Tuning Options
        brightness: filterBrightness.value,
        contrast: filterContrast.value,
        saturation: filterSaturation.value,
        sharpen: filterSharpen.value
    };

    btnStart.classList.add('hidden');
    btnCancel.classList.remove('hidden');
    progressContainer.classList.remove('hidden');
    progressFill.style.width = '0%';
    progressText.textContent = 'Extracting: 0 frames';

    window.api.onProgress((progress) => {
        progressText.textContent = `Extracting: ${progress.frames} frames processed`;
        if (videoData.fps && modeSelect.value === 'all') {
             const selectedDuration = tEnd - tStart;
             const totalFrames = videoData.fps * selectedDuration;
             let percent = (progress.frames / totalFrames) * 100;
             if(percent > 100) percent = 100;
             progressFill.style.width = `${percent}%`;
        } else {
             let w = parseFloat(progressFill.style.width || 0);
             w = (w + 1) % 100;
             progressFill.style.width = `${w}%`;
        }
    });

    try {
        await window.api.startExtraction(options);
        progressText.textContent = 'Extraction Complete!';
        progressFill.style.width = '100%';
    } catch (err) {
        progressText.textContent = `Error: ${err}`;
    } finally {
        window.api.removeProgressListeners();
        btnStart.classList.remove('hidden');
        btnCancel.classList.add('hidden');
    }
});

btnCancel.addEventListener('click', async () => {
    await window.api.cancelExtraction();
    progressText.textContent = 'Extraction Cancelled.';
    btnStart.classList.remove('hidden');
    btnCancel.classList.add('hidden');
});
