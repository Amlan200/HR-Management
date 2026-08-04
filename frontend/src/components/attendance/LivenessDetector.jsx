import React, { useEffect, useRef, useState, useCallback } from 'react';

// Eye Aspect Ratio landmarks (MediaPipe FaceMesh indices)
const LEFT_EYE = [362, 385, 387, 263, 373, 380];
const RIGHT_EYE = [33, 160, 158, 133, 153, 144];

function euclidean(p1, p2) {
  return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
}

function calcEAR(landmarks, indices) {
  const [p1, p2, p3, p4, p5, p6] = indices.map(i => landmarks[i]);
  const vert1 = euclidean(p2, p6);
  const vert2 = euclidean(p3, p5);
  const horiz = euclidean(p1, p4);
  return (vert1 + vert2) / (2.0 * horiz);
}

export default function LivenessDetector({ onBlinkDetected, onError }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [status, setStatus] = useState('loading'); // loading | scanning | blinked | error
  const [blinkCount, setBlinkCount] = useState(0);
  const earBelowRef = useRef(false);
  const blinkCountRef = useRef(0);
  const faceMeshRef = useRef(null);
  const cameraRef = useRef(null);

  const EAR_THRESHOLD = 0.22;
  const REQUIRED_BLINKS = 1;

  const startDetection = useCallback(async () => {
    try {
      const { FaceMesh } = await import('@mediapipe/face_mesh');
      const { Camera } = await import('@mediapipe/camera_utils');

      const faceMesh = new FaceMesh({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
      });
      faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      faceMesh.onResults((results) => {
        if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) return;
        const landmarks = results.multiFaceLandmarks[0];
        const leftEAR = calcEAR(landmarks, LEFT_EYE);
        const rightEAR = calcEAR(landmarks, RIGHT_EYE);
        const avgEAR = (leftEAR + rightEAR) / 2;

        if (avgEAR < EAR_THRESHOLD) {
          earBelowRef.current = true;
        } else if (earBelowRef.current) {
          earBelowRef.current = false;
          blinkCountRef.current += 1;
          setBlinkCount(blinkCountRef.current);
          if (blinkCountRef.current >= REQUIRED_BLINKS) {
            setStatus('blinked');
            cameraRef.current?.stop();
            onBlinkDetected();
          }
        }
      });

      faceMeshRef.current = faceMesh;
      await faceMesh.initialize();

      const camera = new Camera(videoRef.current, {
        onFrame: async () => {
          if (videoRef.current) {
            await faceMesh.send({ image: videoRef.current });
          }
        },
        width: 320, height: 240
      });

      cameraRef.current = camera;
      await camera.start();
      setStatus('scanning');
    } catch (err) {
      console.error('LivenessDetector error:', err);
      setStatus('error');
      onError?.(err.message || 'Failed to start liveness detection');
    }
  }, [onBlinkDetected, onError]);

  useEffect(() => {
    startDetection();
    return () => {
      cameraRef.current?.stop();
      faceMeshRef.current?.close?.();
    };
  }, [startDetection]);

  return (
    <div className="liveness-detector">
      <div className="liveness-video-wrap">
        <video ref={videoRef} autoPlay muted playsInline className="liveness-video" />
        <canvas ref={canvasRef} style={{ display: 'none' }} />
        {status === 'loading' && (
          <div className="liveness-overlay loading">
            <div className="liveness-spinner" />
            <p>Loading AI model...</p>
          </div>
        )}
        {status === 'scanning' && (
          <div className="liveness-overlay scanning">
            <div className="liveness-scan-ring" />
            <div className="liveness-scan-line" />
          </div>
        )}
        {status === 'blinked' && (
          <div className="liveness-overlay success">
            <div className="liveness-check">✓</div>
          </div>
        )}
        {status === 'error' && (
          <div className="liveness-overlay error">
            <p>⚠️ Could not start camera</p>
          </div>
        )}
      </div>
      <div className="liveness-instructions">
        {status === 'loading' && <span>⏳ Initialising liveness check...</span>}
        {status === 'scanning' && (
          <span className="liveness-pulse">👁️ Please blink naturally to verify you're live</span>
        )}
        {status === 'blinked' && <span className="text-success">✅ Liveness confirmed! ({blinkCount} blink detected)</span>}
        {status === 'error' && <span className="text-error">Camera error — try refreshing</span>}
      </div>
    </div>
  );
}
