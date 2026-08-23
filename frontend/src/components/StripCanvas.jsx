import React, { useEffect, useRef, useState } from 'react';
import RetroButton from './RetroButton';
import { Download, RefreshCw, FileText, CheckCircle } from 'lucide-react';

const StripCanvas = ({ roomId, selections, pairedCaptures, socket }) => {
  const canvasRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [imagesLoaded, setImagesLoaded] = useState(false);

  // Load and render images to canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // 1. Set canvas sizing: 450px wide by 1500px high
    const width = 450;
    const height = 1500;
    canvas.width = width;
    canvas.height = height;

    // Helper to load an image from dataURL asynchronously
    const loadImage = (src) => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = (e) => reject(e);
        img.src = src;
      });
    };

    // Helper to draw centered-cropped image inside a bounding box
    const drawCroppedImage = (image, x, y, targetW, targetH) => {
      const srcW = image.width;
      const srcH = image.height;
      const srcRatio = srcW / srcH;
      const targetRatio = targetW / targetH;

      let sx, sy, sW, sH;

      if (srcRatio > targetRatio) {
        // Source is wider than target -> crop left/right
        sH = srcH;
        sW = srcH * targetRatio;
        sx = (srcW - sW) / 2;
        sy = 0;
      } else {
        // Source is taller than target -> crop top/bottom
        sW = srcW;
        sH = srcW / targetRatio;
        sx = 0;
        sy = (srcH - sH) / 2;
      }

      ctx.drawImage(image, sx, sy, sW, sH, x, y, targetW, targetH);
    };

    const generateStrip = async () => {
      try {
        // Fill canvas background with retro off-white / polaroid paper color
        ctx.fillStyle = '#FAF9F6'; 
        ctx.fillRect(0, 0, width, height);

        // Draw solid black outer border
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 12;
        ctx.strokeRect(6, 6, width - 12, height - 12);

        // Frame parameters
        const topMargin = 50;
        const leftMargin = 30;
        const frameW = width - (leftMargin * 2); // 390px
        const frameH = 290;
        const gap = 30;
        const dividerX = leftMargin + (frameW / 2); // Split down the center

        // Draw the 4 selected paired images
        for (let i = 0; i < 4; i++) {
          const captureIdx = selections[i];
          const cap = pairedCaptures[captureIdx];
          if (!cap) continue;

          const frameY = topMargin + i * (frameH + gap);

          // Load images in parallel
          const [creatorImg, joinerImg] = await Promise.all([
            loadImage(cap.creatorImage),
            loadImage(cap.joinerImage)
          ]);

          // Draw left half (Creator)
          drawCroppedImage(creatorImg, leftMargin, frameY, frameW / 2, frameH);

          // Draw right half (Joiner)
          drawCroppedImage(joinerImg, dividerX, frameY, frameW / 2, frameH);

          // Draw borders around this frame
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 6;
          ctx.strokeRect(leftMargin, frameY, frameW, frameH);

          // Draw vertical divider between the two users
          ctx.beginPath();
          ctx.moveTo(dividerX, frameY);
          ctx.lineTo(dividerX, frameY + frameH);
          ctx.stroke();
        }

        // Draw Footer area
        const footerY = topMargin + 4 * (frameH + gap) + 10;
        
        // Draw decorative divider line
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(30, footerY);
        ctx.lineTo(width - 30, footerY);
        ctx.stroke();

        // Footer Text Settings
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        
        // Header Text: "★ NEO-BOOTH ★"
        ctx.font = 'black 28px "Space Mono", monospace';
        ctx.fillText('★ NEO-BOOTH ★', width / 2, footerY + 50);

        // Subtext details
        ctx.font = 'bold 14px "Space Mono", monospace';
        
        // Room Info
        ctx.fillText(`SESSION ID: ${roomId}`, width / 2, footerY + 85);

        // Timestamp
        const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
        const dateStr = new Date().toLocaleDateString('en-US', options).toUpperCase();
        ctx.fillText(dateStr, width / 2, footerY + 110);

        // Footer Brand Message
        ctx.font = 'italic 10px "Space Mono", monospace';
        ctx.fillText('CO-OP MULTI-DEVICE PHOTOBOOTH', width / 2, footerY + 140);

        // Update preview URL for responsive img rendering in browser
        setPreviewUrl(canvas.toDataURL('image/png'));
        setImagesLoaded(true);
      } catch (err) {
        console.error('Error generating photostrip:', err);
      }
    };

    generateStrip();
  }, [selections, pairedCaptures, roomId]);

  // Trigger file download
  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement('a');
    link.download = `photobooth-${roomId}-${Date.now()}.png`;
    link.href = previewUrl;
    link.click();
  };

  const handleRestart = () => {
    socket.emit('request-restart', { roomId });
  };

  return (
    <div className="flex flex-col items-center w-full max-w-xl mx-auto">
      {/* Output Status Banner */}
      <div className="w-full bg-retroGreen border-4 border-black p-4 mb-6 retro-shadow text-black font-mono">
        <h2 className="text-xl font-black uppercase flex items-center gap-2">
          <CheckCircle className="w-6 h-6 fill-current text-white text-black" /> PHOTOSTRIP READY!
        </h2>
        <p className="text-xs font-bold mt-1">
          Your co-op strip has been compiled on-canvas. Download it to save!
        </p>
      </div>

      {/* Render/Preview Section */}
      <div className="bg-white border-4 border-black p-4 retro-shadow mb-8 relative flex items-center justify-center max-w-[340px] md:max-w-[400px]">
        {/* Hidden source canvas */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Scaled preview image for CSS responsiveness */}
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Compiled Photostrip"
            className="w-full max-h-[65vh] object-contain border-2 border-black retro-shadow-sm scanlines"
          />
        ) : (
          <div className="aspect-[3/10] w-[300px] bg-black flex flex-col items-center justify-center text-retroYellow font-mono text-sm animate-pulse">
            <RefreshCw className="w-8 h-8 animate-spin mb-2" />
            Generating Strip...
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-4 w-full">
        <RetroButton
          onClick={handleDownload}
          color="bg-retroCyan"
          disabled={!imagesLoaded}
          className="flex-1"
        >
          <span className="flex items-center justify-center gap-2">
            <Download className="w-5 h-5" /> Download Strip
          </span>
        </RetroButton>

        <RetroButton
          onClick={handleRestart}
          color="bg-retroYellow"
          className="flex-1"
        >
          <span className="flex items-center justify-center gap-2">
            <RefreshCw className="w-5 h-5" /> Shoot Again
          </span>
        </RetroButton>
      </div>
    </div>
  );
};

export default StripCanvas;
