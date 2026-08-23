import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, MonitorPlay } from 'lucide-react';

const CameraFeed = ({ roomId, role, socket, captureRef, onReady, onPeerConnectionChange }) => {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('Initializing camera...');

  // Notify parent of peer connection state based on remote video stream active presence
  useEffect(() => {
    if (onPeerConnectionChange) {
      onPeerConnectionChange(remoteStream !== null);
    }
  }, [remoteStream, onPeerConnectionChange]);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pc = useRef(null);
  const candidateQueue = useRef([]);
  const streamRef = useRef(null);

  // Initialize camera
  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user'
          },
          audio: false
        });
        streamRef.current = stream;
        setLocalStream(stream);
        setCameraError(null);
        setConnectionStatus('Camera active. Establishing link with peer...');

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        // Notify server that local camera is active and ready for WebRTC
        socket.emit('camera-active', { roomId });

        // Notify parent we have local video active
        if (onReady) onReady();
      } catch (err) {
        console.error('Error opening camera:', err);
        setCameraError(err.message || 'Permission denied or no camera found.');
        setConnectionStatus('Camera error.');
      }
    }

    startCamera();

    return () => {
      // Clean up local tracks
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (pc.current) {
        pc.current.close();
      }
    };
  }, []);

  // WebRTC Connection Setup
  useEffect(() => {
    if (!localStream) return;

    const configuration = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };

    const setupPeerConnection = () => {
      pc.current = new RTCPeerConnection(configuration);

      // Add local tracks to peer connection
      localStream.getTracks().forEach(track => {
        pc.current.addTrack(track, localStream);
      });

      // Handle remote tracks
      pc.current.ontrack = (event) => {
        console.log('Received remote track', event.streams[0]);
        setRemoteStream(event.streams[0]);
        setConnectionStatus('Connected to peer!');
      };

      // Handle ICE candidate generation
      pc.current.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('webrtc-ice-candidate', { roomId, candidate: event.candidate });
        }
      };

      pc.current.onconnectionstatechange = () => {
        console.log('Connection state change:', pc.current.connectionState);
        if (pc.current.connectionState === 'connected') {
          setConnectionStatus('Connected to peer!');
        } else if (pc.current.connectionState === 'disconnected' || pc.current.connectionState === 'failed') {
          setConnectionStatus('Peer disconnected.');
          setRemoteStream(null);
        }
      };
    };

    setupPeerConnection();

    // Start RTC signaling if we are already ready and users are connected
    // Listening to WebRTC events
    socket.on('webrtc-offer', async ({ offer }) => {
      if (role === 'joiner' && pc.current) {
        try {
          console.log('Received offer, setting remote desc');
          await pc.current.setRemoteDescription(new RTCSessionDescription(offer));
          
          // Add queued candidates
          while (candidateQueue.current.length > 0) {
            const cand = candidateQueue.current.shift();
            await pc.current.addIceCandidate(new RTCIceCandidate(cand));
          }

          const answer = await pc.current.createAnswer();
          await pc.current.setLocalDescription(answer);
          socket.emit('webrtc-answer', { roomId, answer });
        } catch (err) {
          console.error('Error handling offer:', err);
        }
      }
    });

    socket.on('webrtc-answer', async ({ answer }) => {
      if (role === 'creator' && pc.current) {
        try {
          console.log('Received answer, setting remote desc');
          await pc.current.setRemoteDescription(new RTCSessionDescription(answer));

          // Add queued candidates
          while (candidateQueue.current.length > 0) {
            const cand = candidateQueue.current.shift();
            await pc.current.addIceCandidate(new RTCIceCandidate(cand));
          }
        } catch (err) {
          console.error('Error handling answer:', err);
        }
      }
    });

    socket.on('webrtc-ice-candidate', async ({ candidate }) => {
      if (pc.current) {
        try {
          if (pc.current.remoteDescription && pc.current.remoteDescription.type) {
            await pc.current.addIceCandidate(new RTCIceCandidate(candidate));
          } else {
            candidateQueue.current.push(candidate);
          }
        } catch (err) {
          console.error('Error adding ICE candidate:', err);
        }
      }
    });

    socket.on('initiate-webrtc', async () => {
      // If we are creator, we initiate the RTC offer
      if (role === 'creator' && pc.current) {
        try {
          setConnectionStatus('Initiating WebRTC handshake...');
          const offer = await pc.current.createOffer();
          await pc.current.setLocalDescription(offer);
          socket.emit('webrtc-offer', { roomId, offer });
          console.log('Sent offer to joiner');
        } catch (err) {
          console.error('Error creating offer:', err);
        }
      }
    });

    socket.on('peer-disconnected', () => {
      setConnectionStatus('Peer disconnected. Waiting for them to rejoin...');
      setRemoteStream(null);
      
      // Recreate RTCPeerConnection to prepare for re-handshake
      if (pc.current) {
        pc.current.close();
      }
      setupPeerConnection();
    });

    // If both are already joined (e.g. re-handshake after reconnect)
    if (role === 'creator') {
      socket.emit('request-room-ready-trigger', { roomId }); 
      // Server will fire room-ready if room has 2 users
    }

    return () => {
      socket.off('webrtc-offer');
      socket.off('webrtc-answer');
      socket.off('webrtc-ice-candidate');
      socket.off('initiate-webrtc');
      socket.off('peer-disconnected');
    };
  }, [localStream, roomId, role, socket]);

  // Bind remote video stream
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // Expose local video capture method via ref
  useEffect(() => {
    if (captureRef) {
      captureRef.current = () => {
        if (localVideoRef.current && localStream) {
          const video = localVideoRef.current;
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 480;
          const ctx = canvas.getContext('2d');
          
          // Mirror the captured image to match what the user sees in the mirrored local preview
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          return canvas.toDataURL('image/jpeg', 0.85);
        }
        return null;
      };
    }
  }, [localStream, captureRef]);

  return (
    <div className="flex flex-col w-full">
      {/* Connection Info Bar */}
      <div className="bg-white border-4 border-black px-4 py-2 font-mono text-xs md:text-sm font-bold flex items-center justify-between mb-4 retro-shadow">
        <span className="flex items-center gap-2">
          <span className={`w-3.5 h-3.5 border-2 border-black inline-block ${remoteStream ? 'bg-retroGreen' : 'bg-retroPink'}`}></span>
          STATUS: {connectionStatus}
        </span>
        <span className="bg-retroYellow border-2 border-black px-2 py-0.5 text-xs font-black">
          ROOM: {roomId}
        </span>
      </div>

      {/* Video feeds grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
        {/* Local Feed */}
        <div className="bg-white border-4 border-black retro-shadow flex flex-col">
          <div className="bg-retroCyan border-b-4 border-black px-3 py-1 font-mono text-xs font-black uppercase tracking-wider flex items-center justify-between">
            <span>🔴 YOU (LOCAL CAMERA)</span>
            <Camera className="w-4 h-4" />
          </div>
          <div className="relative aspect-[4/3] bg-black overflow-hidden flex items-center justify-center">
            {cameraError ? (
              <div className="text-white p-4 font-mono text-center text-xs md:text-sm flex flex-col items-center gap-2">
                <CameraOff className="w-10 h-10 text-retroPink" />
                <p>Camera Error: {cameraError}</p>
              </div>
            ) : localStream ? (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover transform scale-x-[-1]"
              />
            ) : (
              <div className="text-retroYellow font-mono text-xs md:text-sm flex flex-col items-center gap-2 animate-pulse">
                <MonitorPlay className="w-10 h-10" />
                <p>Initializing Camera...</p>
              </div>
            )}
          </div>
        </div>

        {/* Remote Feed */}
        <div className="bg-white border-4 border-black retro-shadow flex flex-col">
          <div className="bg-retroPurple border-b-4 border-black px-3 py-1 font-mono text-xs font-black uppercase tracking-wider flex items-center justify-between">
            <span>📡 THEM (PEER STREAM)</span>
            <Camera className="w-4 h-4" />
          </div>
          <div className="relative aspect-[4/3] bg-black overflow-hidden flex items-center justify-center">
            {remoteStream ? (
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-retroPink font-mono text-center p-4 text-xs md:text-sm flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-black bg-retroYellow retro-shadow flex items-center justify-center animate-spin">
                  ⭐
                </div>
                <div className="space-y-1">
                  <p className="font-black uppercase tracking-wider">Awaiting Peer Live Video...</p>
                  <p className="text-[10px] text-gray-400">Share your room link or QR code to connect.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CameraFeed;
