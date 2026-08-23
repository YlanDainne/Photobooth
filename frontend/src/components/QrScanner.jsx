import React, { useEffect, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

const QrScanner = ({ onScanSuccess, onClose }) => {
  const [scanner, setScanner] = useState(null);
  const [cameras, setCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const html5Qrcode = new Html5Qrcode("qr-reader-canvas");
    setScanner(html5Qrcode);

    Html5Qrcode.getCameras().then(devices => {
      if (devices && devices.length > 0) {
        setCameras(devices);
        // Default to back/environment camera if available
        const backCamera = devices.find(device => 
          device.label.toLowerCase().includes('back') || 
          device.label.toLowerCase().includes('environment') || 
          device.label.toLowerCase().includes('rear')
        );
        const defaultCam = backCamera ? backCamera.id : devices[0].id;
        setSelectedCamera(defaultCam);
      } else {
        setError('No cameras found.');
      }
    }).catch(err => {
      console.error(err);
      setError('Camera access permission denied or blocked.');
    });

    return () => {
      if (html5Qrcode.isScanning) {
        html5Qrcode.stop().catch(err => console.error("Error stopping scanner", err));
      }
    };
  }, []);

  useEffect(() => {
    if (!scanner || !selectedCamera) return;

    let active = true;

    const startScanning = async () => {
      try {
        if (scanner.isScanning) {
          await scanner.stop();
        }
        if (!active) return;
        
        await scanner.start(
          selectedCamera,
          {
            fps: 15,
            qrbox: (width, height) => {
              const size = Math.min(width, height) * 0.7;
              return { width: size, height: size };
            }
          },
          (decodedText) => {
            if (scanner.isScanning) {
              scanner.stop().then(() => {
                onScanSuccess(decodedText);
              }).catch(err => {
                console.error(err);
                onScanSuccess(decodedText);
              });
            }
          },
          (errorMessage) => {
            // Silence repetitive frame scanning logs
          }
        );
      } catch (err) {
        console.error(err);
        setError('Failed to start camera viewfinder feed.');
      }
    };

    startScanning();

    return () => {
      active = false;
    };
  }, [scanner, selectedCamera]);

  return (
    <div className="bg-white border-4 border-black p-4 md:p-6 retro-shadow flex flex-col gap-4 font-mono text-black w-full max-w-sm mx-auto">
      <div className="flex justify-between items-center border-b-4 border-black pb-2">
        <h3 className="font-black text-xs md:text-sm uppercase flex items-center gap-1.5">
          📷 SCAN PARTNER'S QR
        </h3>
        <button 
          onClick={onClose}
          className="bg-retroPink border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none shadow-retroSm"
        >
          CLOSE ✕
        </button>
      </div>

      {error ? (
        <div className="bg-retroPink/20 border-4 border-black p-4 text-center text-xs font-black uppercase text-retroPink">
          ⚠️ {error}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {cameras.length > 1 && (
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-black uppercase text-gray-500">SWITCH CAMERA DEVICE:</label>
              <select
                value={selectedCamera}
                onChange={(e) => setSelectedCamera(e.target.value)}
                className="w-full border-2 border-black p-1 text-xs font-mono font-bold focus:outline-none bg-white text-black cursor-pointer"
              >
                {cameras.map(device => (
                  <option key={device.id} value={device.id}>
                    {device.label || `Camera Device ${device.id}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative w-full aspect-square border-4 border-black overflow-hidden bg-black flex justify-center items-center">
            <div id="qr-reader-canvas" className="w-full h-full"></div>
            <div className="absolute inset-0 border-4 border-dashed border-retroYellow pointer-events-none opacity-45 animate-pulse m-12"></div>
          </div>
        </div>
      )}

      <p className="text-[10px] text-gray-500 font-bold text-center uppercase leading-normal">
        Position the QR code within the central box to scan and auto-connect
      </p>
    </div>
  );
};

export default QrScanner;
