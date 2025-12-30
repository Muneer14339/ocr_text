class OCREngine {
  constructor() {
    this.isInitialized = true;
  }

  async initialize() {
    return true;
  }

  async recognize(imageDataUrl, progressCallback) {
    try {
      console.log('=== OCR STARTED ===');
      console.log('Image data length:', imageDataUrl.length);
      
      if (progressCallback) progressCallback(0.1);

      // Check if image is valid
      if (!imageDataUrl.startsWith('data:image')) {
        throw new Error('Invalid image data format');
      }

      if (progressCallback) progressCallback(0.3);

      // Create FormData
      const formData = new FormData();
      formData.append('base64Image', imageDataUrl);
      formData.append('language', 'eng');
      formData.append('isOverlayRequired', 'false');
      formData.append('detectOrientation', 'true');
      formData.append('scale', 'true');
      formData.append('OCREngine', '2');

      console.log('Sending request to OCR.space...');

      if (progressCallback) progressCallback(0.5);

      // Call OCR.space API
      const response = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        body: formData,
        headers: {
          'apikey': 'K87899142388957' // Free public API key
        }
      });

      console.log('Response status:', response.status);

      if (progressCallback) progressCallback(0.8);

      const result = await response.json();
      
      console.log('=== API RESPONSE ===');
      console.log('Full response:', JSON.stringify(result, null, 2));
      console.log('OCRExitCode:', result.OCRExitCode);
      console.log('IsErroredOnProcessing:', result.IsErroredOnProcessing);
      
      if (result.ErrorMessage) {
        console.error('API Error Message:', result.ErrorMessage);
      }
      
      if (result.ErrorDetails) {
        console.error('API Error Details:', result.ErrorDetails);
      }

      if (progressCallback) progressCallback(1.0);

      if (result.OCRExitCode === 1 && result.ParsedResults && result.ParsedResults.length > 0) {
        const text = result.ParsedResults[0].ParsedText;
        console.log('Extracted text:', text);
        return text;
      } else if (result.OCRExitCode === 2) {
        throw new Error('Parsed Successfully but no text found');
      } else if (result.OCRExitCode === 3) {
        throw new Error('OCR Engine Error: ' + (result.ErrorMessage || 'Unknown error'));
      } else if (result.OCRExitCode === 4) {
        throw new Error('OCR Error: ' + (result.ErrorMessage || 'Processing failed'));
      } else {
        throw new Error('OCR Exit Code: ' + result.OCRExitCode + ', Message: ' + (result.ErrorMessage || 'Unknown'));
      }
    } catch (error) {
      console.error('=== OCR ERROR ===');
      console.error('Error type:', error.name);
      console.error('Error message:', error.message);
      console.error('Full error:', error);
      throw new Error('Failed to extract text: ' + error.message);
    }
  }
}