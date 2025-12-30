class OCRApp {
  constructor() {
    this.currentScreen = 'welcome';
    this.extractedText = '';
    this.ocrEngine = new OCREngine();
    this.imageProcessor = new ImageProcessor();
    
    this.init();
  }

  init() {
    this.bindEvents();
    this.checkForPendingImage();
    this.showScreen('welcome');
  }

  bindEvents() {
    document.getElementById('start-btn').addEventListener('click', () => {
      this.startScreenshot();
    });

    document.getElementById('copy-btn').addEventListener('click', () => {
      this.copyToClipboard();
    });

    document.getElementById('download-btn').addEventListener('click', () => {
      this.downloadText();
    });

    document.getElementById('new-capture-btn').addEventListener('click', () => {
      this.showScreen('welcome');
      chrome.storage.local.remove(['ocrImage', 'ocrStatus']);
    });

    document.getElementById('retry-btn').addEventListener('click', () => {
      this.showScreen('welcome');
      chrome.storage.local.remove(['ocrImage', 'ocrStatus']);
    });
  }

  checkForPendingImage() {
    chrome.storage.local.get(['ocrImage', 'ocrStatus'], (result) => {
      if (result.ocrImage && result.ocrStatus === 'ready') {
        console.log('Found pending image, processing...');
        this.processImage(result.ocrImage);
        chrome.storage.local.set({ ocrStatus: 'processing' });
      }
    });
  }

  showScreen(screenName) {
    document.querySelectorAll('.screen').forEach(screen => {
      screen.classList.remove('active');
    });
    
    const targetScreen = document.getElementById(`${screenName}-screen`);
    if (targetScreen) {
      targetScreen.classList.add('active');
      this.currentScreen = screenName;
    }
  }

  startScreenshot() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        const currentUrl = tabs[0].url;
        
        if (currentUrl.startsWith('chrome://') || 
            currentUrl.startsWith('chrome-extension://') ||
            currentUrl.startsWith('edge://') ||
            currentUrl.startsWith('about:')) {
          alert('❌ Cannot capture screenshots on browser internal pages.\n\nPlease open a regular website (http:// or https://) to use OCR.');
          return;
        }

        // Clear any previous data
        chrome.storage.local.remove(['ocrImage', 'ocrStatus']);

        chrome.tabs.sendMessage(
          tabs[0].id,
          { action: 'startSelection' },
          (response) => {
            if (chrome.runtime.lastError) {
              console.log('Injecting content script...');
              chrome.scripting.executeScript({
                target: { tabId: tabs[0].id },
                files: ['content/content.js']
              }).then(() => {
                return chrome.scripting.insertCSS({
                  target: { tabId: tabs[0].id },
                  files: ['content/content.css']
                });
              }).then(() => {
                setTimeout(() => {
                  chrome.tabs.sendMessage(tabs[0].id, { action: 'startSelection' });
                }, 100);
              }).catch((error) => {
                this.showError('Error: ' + error.message);
              });
            }
          }
        );
        
        // DON'T close the popup - keep it open
        // window.close();
      }
    });
  }

  async processImage(imageData) {
    this.showScreen('processing');
    
    try {
      console.log('Enhancing image...');
      const processedImage = await this.imageProcessor.enhance(imageData);
      
      console.log('Starting OCR...');
      const text = await this.ocrEngine.recognize(processedImage, (progress) => {
        this.updateProgress(progress);
      });

      console.log('OCR completed:', text);
      this.extractedText = text;
      this.displayResult(text);
      
      // Clear storage after processing
      chrome.storage.local.remove(['ocrImage', 'ocrStatus']);
    } catch (error) {
      console.error('OCR Error:', error);
      this.showError('OCR processing failed: ' + error.message);
      chrome.storage.local.remove(['ocrImage', 'ocrStatus']);
    }
  }

  updateProgress(progress) {
    const percentage = Math.round(progress * 100);
    const progressFill = document.getElementById('progress-fill');
    const progressText = document.getElementById('progress-text');
    
    if (progressFill) progressFill.style.width = percentage + '%';
    if (progressText) progressText.textContent = percentage + '%';
  }

  displayResult(text) {
    this.showScreen('result');
    const textOutput = document.getElementById('text-output');
    
    if (text && text.trim()) {
      textOutput.value = text.trim();
    } else {
      textOutput.value = 'No text detected. Please try again with a clearer image.';
    }
  }

  copyToClipboard() {
    const textOutput = document.getElementById('text-output');
    textOutput.select();
    document.execCommand('copy');
    
    const notification = document.getElementById('copy-notification');
    notification.classList.add('show');
    
    setTimeout(() => {
      notification.classList.remove('show');
    }, 2000);
  }

  downloadText() {
    const text = this.extractedText;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `ocr-text-${Date.now()}.txt`;
    a.click();
    
    URL.revokeObjectURL(url);
  }

  showError(message) {
    this.showScreen('error');
    document.getElementById('error-message').textContent = message;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new OCRApp();
});