import React, { useRef, useState, useEffect } from 'react';

export default function CameraCapture({ onCapture, onError }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [preview, setPreview] = useState(null); // base64 preview
  const [cameraReady, setCameraReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => setCameraReady(true);
      }
    } catch (err) {
      let msg = 'Camera not available';
      if (err.name === 'NotAllowedError') msg = '🔒 Camera permission denied. Please allow camera access in your browser settings.';
      else if (err.name === 'NotFoundError') msg = '📷 No camera found on this device.';
      else if (err.name === 'OverconstrainedError') msg = '⚙️ Camera constraints not supported on this device.';
      setError(msg);
      onError?.(msg);
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
  };

  const captureSnapshot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setPreview(dataUrl);
    stopCamera();

    // Convert to Blob
    canvas.toBlob(blob => onCapture(blob, dataUrl), 'image/jpeg', 0.85);
  };

  const retake = () => {
    setPreview(null);
    startCamera();
    setCameraReady(false);
    onCapture(null, null);
  };

  if (error) {
    return (
      <div className="camera-error">
        <p>{error}</p>
        <button className="btn btn-secondary" onClick={startCamera}>Try Again</button>
      </div>
    );
  }

  return (
    <div className="camera-capture">
      {!preview ? (
        <>
          <div className="camera-viewfinder">
            <video ref={videoRef} autoPlay muted playsInline className="camera-video" />
            <div className="camera-face-guide" />
          </div>
          <button
            className="btn btn-primary btn-capture"
            onClick={captureSnapshot}
            disabled={!cameraReady}
          >
            📸 Take Selfie
          </button>
        </>
      ) : (
        <>
          <div className="camera-preview">
            <img src={preview} alt="Selfie preview" className="selfie-preview" />
            <div className="preview-badge">✓ Selfie captured</div>
          </div>
          <button className="btn btn-secondary" onClick={retake}>🔄 Retake</button>
        </>
      )}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  );
}
