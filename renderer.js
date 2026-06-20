let videoData = null;
let outputDir = null;

const btnSelectVideo = document.getElementById('btn-select-video');
const videoInfo = document.getElementById('video-info');
const btnSelectDir = document.getElementById('btn-select-dir');
const dirInfo = document.getElementById('dir-info');
const btnStart = document.getElementById('btn-start');
const btnCancel = document.getElementById('btn-cancel');

const formatSelect = document.getElementById('output-format');
const qualityGroup = document.getElementById('quality-group');
const qualitySlider = document.getElementById('quality-slider');
const qualityValue = document.getElementById('quality-value');

const modeSelect = document.getElementById('extraction-mode');
const frameValueGroup = document.getElementById('frame-value-group');
const frameValueInput = document.getElementById('frame-value-input');
const frameValueLabel = document.getElementById('frame-value-label');

const progressContainer = document.getElementById('progress-container');
const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');

formatSelect.addEventListener('change', () => {
    if (formatSelect.value === 'jpg') {
        qualityGroup.style.display = 'block';
    } else {
        qualityGroup.style.display = 'none';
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
            frameValueLabel.textContent = 'Frames per second:';
            frameValueInput.value = 1;
        } else if (modeSelect.value === 'interval') {
            frameValueLabel.textContent = 'Extract 1 every N frames:';
            frameValueInput.value = 10;
        }
    }
});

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
        document.getElementById('info-res').textContent = `${result.width}x${result.height}`;
        document.getElementById('info-fps').textContent = result.fps ? result.fps.toFixed(2) : 'Unknown';
        document.getElementById('info-duration').textContent = result.duration ? result.duration.toFixed(2) : 'Unknown';
        videoInfo.classList.remove('hidden');
        checkReady();
    }
});

btnSelectDir.addEventListener('click', async () => {
    const dir = await window.api.openDirectory();
    if (dir) {
        outputDir = dir;
        document.getElementById('info-dir').textContent = dir;
        dirInfo.classList.remove('hidden');
        checkReady();
    }
});

btnStart.addEventListener('click', async () => {
    const options = {
        videoPath: videoData.path,
        outputDir: outputDir,
        format: formatSelect.value,
        quality: parseInt(qualitySlider.value, 10),
        mode: modeSelect.value,
        frameValue: frameValueInput.value
    };

    btnStart.classList.add('hidden');
    btnCancel.classList.remove('hidden');
    progressContainer.classList.remove('hidden');
    progressBar.style.width = '0%';
    progressText.textContent = 'Extracting: 0 frames';

    window.api.onProgress((progress) => {
        progressText.textContent = `Extracting: ${progress.frames} frames processed`;
        if (videoData.fps && videoData.duration && modeSelect.value === 'all') {
             const totalFrames = videoData.fps * videoData.duration;
             let percent = (progress.frames / totalFrames) * 100;
             if(percent > 100) percent = 100;
             progressBar.style.width = `${percent}%`;
        } else {
             let w = parseFloat(progressBar.style.width || 0);
             w = (w + 1) % 100;
             progressBar.style.width = `${w}%`;
        }
    });

    try {
        await window.api.startExtraction(options);
        progressText.textContent = 'Extraction Complete!';
        progressBar.style.width = '100%';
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
