class ImageProcessor {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
  }

  enhance(imageDataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      
      img.onload = () => {
        try {
          const scale = 2;
          this.canvas.width = img.width * scale;
          this.canvas.height = img.height * scale;

          this.ctx.filter = 'grayscale(100%) contrast(150%) brightness(110%)';
          this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);

          this.ctx.filter = 'none';

          const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
          this.sharpen(imageData);
          this.ctx.putImageData(imageData, 0, 0);

          const enhancedDataUrl = this.canvas.toDataURL('image/png');
          resolve(enhancedDataUrl);
        } catch (error) {
          reject(error);
        }
      };

      img.onerror = () => {
        reject(new Error('Failed to load image'));
      };

      img.src = imageDataUrl;
    });
  }

  sharpen(imageData) {
    const weights = [
      0, -1, 0,
      -1, 5, -1,
      0, -1, 0
    ];

    const side = Math.round(Math.sqrt(weights.length));
    const halfSide = Math.floor(side / 2);
    const src = imageData.data;
    const sw = imageData.width;
    const sh = imageData.height;
    const w = sw;
    const h = sh;
    const output = new Uint8ClampedArray(src.length);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sy = y;
        const sx = x;
        const dstOff = (y * w + x) * 4;
        let r = 0, g = 0, b = 0;

        for (let cy = 0; cy < side; cy++) {
          for (let cx = 0; cx < side; cx++) {
            const scy = sy + cy - halfSide;
            const scx = sx + cx - halfSide;

            if (scy >= 0 && scy < sh && scx >= 0 && scx < sw) {
              const srcOff = (scy * sw + scx) * 4;
              const wt = weights[cy * side + cx];
              r += src[srcOff] * wt;
              g += src[srcOff + 1] * wt;
              b += src[srcOff + 2] * wt;
            }
          }
        }

        output[dstOff] = r;
        output[dstOff + 1] = g;
        output[dstOff + 2] = b;
        output[dstOff + 3] = src[dstOff + 3];
      }
    }

    for (let i = 0; i < src.length; i++) {
      src[i] = output[i];
    }
  }

  grayscale(imageData) {
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
      data[i] = avg;
      data[i + 1] = avg;
      data[i + 2] = avg;
    }
  }

  contrast(imageData, factor) {
    const data = imageData.data;
    factor = (259 * (factor + 255)) / (255 * (259 - factor));
    
    for (let i = 0; i < data.length; i += 4) {
      data[i] = factor * (data[i] - 128) + 128;
      data[i + 1] = factor * (data[i + 1] - 128) + 128;
      data[i + 2] = factor * (data[i + 2] - 128) + 128;
    }
  }
}