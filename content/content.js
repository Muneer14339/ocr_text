class ScreenshotCapture {
  constructor() {
    this.isSelecting = false;
    this.startX = 0;
    this.startY = 0;
    this.overlay = null;
    this.selectionBox = null;
    this.init();
  }

  init() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'startSelection') {
        this.startSelectionMode();
        sendResponse({ success: true });
      }
    });
  }

  createOverlay() {
    this.overlay = document.createElement('div');
    this.overlay.id = 'ocr-screenshot-overlay';
    this.overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.4);
      z-index: 999999;
      cursor: crosshair;
    `;

    this.selectionBox = document.createElement('div');
    this.selectionBox.id = 'ocr-selection-box';
    this.selectionBox.style.cssText = `
      position: fixed;
      border: 2px solid #00ff88;
      background: rgba(0, 255, 136, 0.1);
      box-shadow: 0 0 20px rgba(0, 255, 136, 0.5);
      z-index: 9999999;
      display: none;
      pointer-events: none;
    `;

    document.body.appendChild(this.overlay);
    document.body.appendChild(this.selectionBox);
  }

  startSelectionMode() {
    if (this.isSelecting) return;
    
    this.isSelecting = true;
    this.createOverlay();

    this.overlay.addEventListener('mousedown', this.onMouseDown.bind(this));
    this.overlay.addEventListener('mousemove', this.onMouseMove.bind(this));
    this.overlay.addEventListener('mouseup', this.onMouseUp.bind(this));
    this.overlay.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.cancelSelection();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.cancelSelection();
      }
    });
  }

  onMouseDown(e) {
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.selectionBox.style.display = 'block';
    this.updateSelectionBox(e.clientX, e.clientY);
  }

  onMouseMove(e) {
    if (!this.selectionBox || this.selectionBox.style.display === 'none') return;
    this.updateSelectionBox(e.clientX, e.clientY);
  }

  updateSelectionBox(currentX, currentY) {
    const x = Math.min(this.startX, currentX);
    const y = Math.min(this.startY, currentY);
    const width = Math.abs(currentX - this.startX);
    const height = Math.abs(currentY - this.startY);

    this.selectionBox.style.left = x + 'px';
    this.selectionBox.style.top = y + 'px';
    this.selectionBox.style.width = width + 'px';
    this.selectionBox.style.height = height + 'px';
  }

  onMouseUp(e) {
    const endX = e.clientX;
    const endY = e.clientY;

    const x = Math.min(this.startX, endX);
    const y = Math.min(this.startY, endY);
    const width = Math.abs(endX - this.startX);
    const height = Math.abs(endY - this.startY);

    if (width < 10 || height < 10) {
      this.cancelSelection();
      return;
    }

    const bounds = {
      x: x,
      y: y,
      width: width,
      height: height,
      devicePixelRatio: window.devicePixelRatio
    };

    this.captureArea(bounds);
  }

  captureArea(bounds) {
    console.log('Capturing screenshot...');
    chrome.runtime.sendMessage({ action: 'captureScreenshot' }, (response) => {
      if (response && response.error) {
        alert('Screenshot capture failed: ' + response.error);
        this.cancelSelection();
        return;
      }

      if (response && response.dataUrl) {
        console.log('Screenshot captured, cropping...');
        this.cropAndSend(response.dataUrl, bounds);
      }
    });
  }

  cropAndSend(dataUrl, bounds) {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      const scale = window.devicePixelRatio;
      const cropX = bounds.x * scale;
      const cropY = bounds.y * scale;
      const cropWidth = bounds.width * scale;
      const cropHeight = bounds.height * scale;

      canvas.width = cropWidth;
      canvas.height = cropHeight;

      ctx.drawImage(
        img,
        cropX, cropY, cropWidth, cropHeight,
        0, 0, cropWidth, cropHeight
      );

      const croppedDataUrl = canvas.toDataURL('image/png');
      
      console.log('Image cropped, sending to background...');
      
      // Save to storage and open popup
      chrome.storage.local.set({ 
        ocrImage: croppedDataUrl,
        ocrStatus: 'ready'
      }, () => {
        console.log('Image saved to storage');
        // Open popup
        chrome.runtime.sendMessage({ action: 'openPopup' });
      });

      this.cancelSelection();
    };

    img.onerror = () => {
      alert('Failed to process screenshot');
      this.cancelSelection();
    };

    img.src = dataUrl;
  }

  cancelSelection() {
    this.isSelecting = false;
    if (this.overlay) this.overlay.remove();
    if (this.selectionBox) this.selectionBox.remove();
    this.overlay = null;
    this.selectionBox = null;
  }
}

const screenshotCapture = new ScreenshotCapture();