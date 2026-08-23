import React, { useState, useEffect, useRef } from 'react';
import { socket } from './utils/socket';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  Users,
  Sparkles,
  HelpCircle,
  RefreshCw,
  AlertTriangle,
  QrCode,
  Link as LinkIcon,
  Home,
  Check
} from 'lucide-react';
import CameraFeed from './components/CameraFeed';
import Selection from './components/Selection';
import StripCanvas from './components/StripCanvas';
import RetroButton from './components/RetroButton';
import Dashboard from './components/Dashboard';
import KnowMeQuiz from './components/KnowMeQuiz';
import QrScanner from './components/QrScanner';

function App() {
  const [roomId, setRoomId] = useState('');
  const [role, setRole] = useState(null); // 'creator' | 'joiner'
  const [view, setView] = useState('welcome'); // 'welcome' | 'dashboard' | 'booth' | 'selection' | 'output' | 'quiz-...'
  const [inputRoomId, setInputRoomId] = useState('');

  // App States
  const [peerConnected, setPeerConnected] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [pairedCaptures, setPairedCaptures] = useState(Array(6).fill(null));
  const [selections, setSelections] = useState([]);
  const [currentCaptureIndex, setCurrentCaptureIndex] = useState(0);
  const [countdown, setCountdown] = useState(null);
  const [flash, setFlash] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [serverLocalIp, setServerLocalIp] = useState('');

  // [NEW] Quiz States
  const [quizRoundInfo, setQuizRoundInfo] = useState({
    roundIndex: 0,
    totalRounds: 5,
    question: '',
    scores: { creator: 0, joiner: 0 }
  });
  const [quizReadiness, setQuizReadiness] = useState([]);
  const [quizSelectedRounds, setQuizSelectedRounds] = useState(5);
  const [quizPartnerStatus, setQuizPartnerStatus] = useState(''); // 'submitted-answer' | 'submitted-guess' | ''
  const [quizRoundResults, setQuizRoundResults] = useState(null);
  const [quizFinalResults, setQuizFinalResults] = useState(null);

  // [NEW] Nickname States
  const [roomUsers, setRoomUsers] = useState([]);
  const [nicknameInput, setNicknameInput] = useState('');
  const [hasSubmittedNickname, setHasSubmittedNickname] = useState(false);

  // [NEW] QR Scanner Toggle
  const [showScanner, setShowScanner] = useState(false);

  const captureRef = useRef(null);
  const countdownInterval = useRef(null);

  // Check URL query parameters for auto-joining room code
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setInputRoomId(roomParam.toUpperCase());
    }
  }, []);

  // Socket event listeners setup
  useEffect(() => {
    socket.connect();

    socket.on('connect', () => {
      console.log('Socket client connected');
    });

    socket.on('room-created', ({ roomId, localIp }) => {
      setRoomId(roomId);
      setServerLocalIp(localIp || '');
      setRole('creator');
      setView('welcome');
      setErrorMsg('');
    });

    socket.on('room-joined', ({ roomId, role }) => {
      setRoomId(roomId);
      setRole(role);
      setView('set-nickname'); // Route both to nickname setup
      setErrorMsg('');
    });

    socket.on('room-ready', () => {
      setPeerConnected(true);
      setView('set-nickname'); // Route both to nickname setup
    });

    socket.on('initiate-webrtc', () => {
      setPeerConnected(true);
    });

    socket.on('peer-disconnected', () => {
      setPeerConnected(false);
      setRoomUsers([]);
      setHasSubmittedNickname(false);
      setNicknameInput('');
      setView('welcome'); // Safely redirect back to lobby
    });

    socket.on('users-updated', ({ users }) => {
      setRoomUsers(users);
    });

    // Dynamic feature switcher handler
    socket.on('navigate-to', ({ view }) => {
      setView(view);
      setQuizPartnerStatus('');
      if (view === 'dashboard' || view === 'welcome' || view === 'quiz-setup') {
        setQuizRoundResults(null);
        setQuizFinalResults(null);
        setQuizReadiness([]);
      }
      setErrorMsg('');
    });

    // Quiz Socket Listener Hooks
    socket.on('quiz-rounds-updated', ({ rounds }) => {
      setQuizSelectedRounds(rounds);
    });

    socket.on('quiz-readiness-updated', ({ readiness }) => {
      setQuizReadiness(readiness);
    });

    socket.on('quiz-start-round', ({ roundIndex, totalRounds, question, scores }) => {
      setQuizRoundInfo({ roundIndex, totalRounds, question, scores });
      setQuizPartnerStatus('');
      setQuizRoundResults(null);
      setQuizFinalResults(null);
    });

    socket.on('quiz-partner-answered', () => {
      setQuizPartnerStatus('submitted-answer');
    });

    socket.on('quiz-partner-guessed', () => {
      setQuizPartnerStatus('submitted-guess');
    });

    socket.on('quiz-round-results', (results) => {
      setQuizRoundResults(results);
      setQuizPartnerStatus('');
    });

    socket.on('quiz-game-over', (results) => {
      setQuizFinalResults(results);
    });

    socket.on('countdown-started', () => {
      let count = 3;
      setCountdown(count);

      if (countdownInterval.current) clearInterval(countdownInterval.current);

      countdownInterval.current = setInterval(() => {
        count -= 1;
        if (count > 0) {
          setCountdown(count);
        } else if (count === 0) {
          setCountdown('CHEESE! 📸');

          setFlash(true);
          setTimeout(() => setFlash(false), 200);

          if (captureRef.current) {
            const imgData = captureRef.current();
            if (imgData) {
              socket.emit('upload-capture', {
                roomId: socket.roomId || roomId,
                index: currentCaptureIndex,
                imgData
              });
            }
          }
        } else {
          clearInterval(countdownInterval.current);
          setCountdown(null);
          setCurrentCaptureIndex(prev => Math.min(prev + 1, 6));
        }
      }, 1000);
    });

    socket.on('capture-paired', ({ index, creatorImage, joinerImage }) => {
      setPairedCaptures(prev => {
        const next = [...prev];
        next[index] = { creatorImage, joinerImage };
        return next;
      });
    });

    socket.on('go-to-selection', () => {
      setView('selection');
    });

    socket.on('selection-updated', ({ selections }) => {
      setSelections(selections);
    });

    socket.on('start-generation', () => {
      setView('output');
    });

    socket.on('restart-booth', () => {
      setPairedCaptures(Array(6).fill(null));
      setSelections([]);
      setCurrentCaptureIndex(0);
      setCountdown(null);
      setView('booth');
    });

    socket.on('error-msg', ({ message }) => {
      setErrorMsg(message);
    });

    return () => {
      socket.off('connect');
      socket.off('room-created');
      socket.off('room-joined');
      socket.off('room-ready');
      socket.off('initiate-webrtc');
      socket.off('peer-disconnected');
      socket.off('navigate-to');
      socket.off('quiz-rounds-updated');
      socket.off('quiz-readiness-updated');
      socket.off('quiz-start-round');
      socket.off('quiz-partner-answered');
      socket.off('quiz-partner-guessed');
      socket.off('quiz-round-results');
      socket.off('quiz-game-over');
      socket.off('countdown-started');
      socket.off('capture-paired');
      socket.off('go-to-selection');
      socket.off('selection-updated');
      socket.off('start-generation');
      socket.off('restart-booth');
      socket.off('error-msg');
      socket.off('users-updated');
      if (countdownInterval.current) clearInterval(countdownInterval.current);
    };
  }, [roomId, currentCaptureIndex]);

  useEffect(() => {
    socket.roomId = roomId;
  }, [roomId]);

  const handleSaveNickname = (e) => {
    e.preventDefault();
    if (!nicknameInput.trim()) return;
    setHasSubmittedNickname(true);
    socket.emit('set-nickname', { roomId, nickname: nicknameInput.trim() });
  };

  // Nickname Selector Helpers
  const myUser = roomUsers.find(u => u.id === socket.id);
  const partnerUser = roomUsers.find(u => u.id !== socket.id);
  const myNickname = myUser?.nickname || (role === 'creator' ? 'Creator' : 'Joiner');
  const partnerNickname = partnerUser?.nickname || (role === 'creator' ? 'Joiner' : 'Creator');
  const creatorNickname = roomUsers.find(u => u.role === 'creator')?.nickname || 'Creator';
  const joinerNickname = roomUsers.find(u => u.role === 'joiner')?.nickname || 'Joiner';

  const handleCreateRoom = () => {
    socket.emit('create-room');
  };

  const handleJoinRoom = (e) => {
    if (e) e.preventDefault();
    if (!inputRoomId.trim()) {
      setErrorMsg('Please enter a room code.');
      return;
    }
    socket.emit('join-room', { roomId: inputRoomId.trim() });
  };

  const triggerSnap = () => {
    if (currentCaptureIndex >= 6) {
      setErrorMsg('Limit reached (6 max). Go to select photos.');
      return;
    }
    socket.emit('start-countdown', { roomId });
  };

  const handleGoToSelection = () => {
    const pairedCount = pairedCaptures.filter(c => c !== null).length;
    if (pairedCount < 4) {
      setErrorMsg('You need to take at least 4 pictures before choosing!');
      return;
    }
    socket.emit('request-selection', { roomId });
  };

  const getDynamicJoinLink = () => {
    if (!roomId) return '';
    const host = serverLocalIp && window.location.hostname === 'localhost' ? serverLocalIp : window.location.hostname;
    const port = window.location.port ? `:${window.location.port}` : '';
    return `${window.location.protocol}//${host}${port}/?room=${roomId}`;
  };

  const handleCopyLink = () => {
    const link = getDynamicJoinLink();
    navigator.clipboard.writeText(link);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const joinLink = getDynamicJoinLink();

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <div className="bg-black text-retroYellow py-2 font-mono text-xs md:text-sm font-bold border-b-4 border-black overflow-hidden relative select-none">
        <div className="animate-marquee flex gap-12">
          <span>★ LDR COUPLES HUB ★ CONNECT & PLAY SYNCHRONIZED ACTIVITIES</span>
          <span>⚡ TURN-BASED COUPLES QUIZ GAME OUT NOW ★ TEST YOUR MEMORY</span>
          <span>📸 STITCH RETRO VERTICAL SPLITSCREEN PHOTOSTRIPS</span>
          <span>★ LDR COUPLES HUB ★ CONNECT & PLAY SYNCHRONIZED ACTIVITIES</span>
          <span>⚡ TURN-BASED COUPLES QUIZ GAME OUT NOW ★ TEST YOUR MEMORY</span>
          <span>📸 STITCH RETRO VERTICAL SPLITSCREEN PHOTOSTRIPS</span>
        </div>
      </div>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 flex flex-col items-center justify-center relative">
        {flash && (
          <div className="fixed inset-0 bg-white z-50 transition-opacity duration-75 pointer-events-none opacity-100" />
        )}

        {view !== 'welcome' && view !== 'dashboard' && (
          <div className="w-full max-w-4xl flex items-center justify-between bg-white border-4 border-black p-3 mb-6 retro-shadow">
            <span className="font-mono text-xs md:text-sm font-black uppercase">
              📍 ACTIVE PORTAL: {view.startsWith('quiz') ? '🧠 KNOW ME QUIZ' : '📸 RETRO PHOTOBOOTH'}
            </span>
            <RetroButton
              onClick={() => socket.emit('request-dashboard', { roomId })}
              color="bg-retroPink"
              size="sm"
              className="text-xs"
            >
              🏠 HUB MENU
            </RetroButton>
          </div>
        )}

        {view === 'welcome' && (
          <div className="w-full max-w-md bg-white border-4 border-black p-6 md:p-8 retro-shadow flex flex-col gap-6">
            {showScanner ? (
              <QrScanner
                onScanSuccess={(decodedText) => {
                  setShowScanner(false);
                  try {
                    const url = new URL(decodedText);
                    const code = url.searchParams.get("room");
                    if (code && code.length === 5) {
                      setInputRoomId(code.toUpperCase());
                      socket.emit('join-room', { roomId: code.toUpperCase() });
                    } else {
                      const clean = decodedText.trim().toUpperCase();
                      if (clean.length === 5) {
                        setInputRoomId(clean);
                        socket.emit('join-room', { roomId: clean });
                      }
                    }
                  } catch (e) {
                    const clean = decodedText.trim().toUpperCase();
                    if (clean.length === 5) {
                      setInputRoomId(clean);
                      socket.emit('join-room', { roomId: clean });
                    } else {
                      setErrorMsg("INVALID QR CODE: NO 5-LETTER ROOM CODE DETECTED.");
                    }
                  }
                }}
                onClose={() => setShowScanner(false)}
              />
            ) : (
              <>
                <div className="text-center">
                  <div className="inline-block bg-retroYellow border-4 border-black p-3 mb-3 rotate-[-3deg] retro-shadow-sm">
                    <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tighter">
                      LDR COUPLES HUB
                    </h1>
                  </div>
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-gray-500">
                    Bridge the distance. Play, snap & connect.
                  </p>
                </div>

                <div className="bg-retroCyan/10 border-4 border-black p-4 text-center retro-shadow-sm">
                  <h2 className="text-sm font-black uppercase tracking-tight">
                    🔗 BRIDGING THE GAP
                  </h2>
                  <p className="text-[11px] md:text-xs font-mono font-bold leading-normal mt-1.5 text-gray-700">
                    A private space designed specifically for Long-Distance Relationship couples. Create a room code, invite your partner, and explore sync gameplay!
                  </p>
                </div>

                {errorMsg && (
                  <div className="bg-retroPink border-4 border-black p-3 font-mono text-xs font-black flex items-center gap-2 retro-shadow-sm">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <span>{errorMsg.toUpperCase()}</span>
                  </div>
                )}

                {roomId && !peerConnected ? (
                  <div className="flex flex-col gap-5">
                    <div className="bg-retroPurple border-4 border-black p-4 text-center retro-shadow-sm">
                      <span className="bg-white border-2 border-black px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wide">LOBBY HOST</span>
                      <h3 className="font-mono font-black text-sm uppercase mt-2">AWAITING PARTNER...</h3>
                      <p className="text-[10px] text-gray-600 mt-1 font-bold">Your partner should scan the QR or join Room {roomId}</p>
                    </div>
                    <div className="bg-retroYellow border-4 border-black p-3 self-center retro-shadow-sm flex items-center justify-center">
                      <QRCodeSVG value={joinLink} size={140} fgColor="#000000" bgColor="#FFE600" />
                    </div>
                    <div className="border-t-4 border-black border-dashed pt-4 flex flex-col gap-2">
                      <span className="text-[10px] font-black text-gray-500 uppercase text-center block">Copy Join Link:</span>
                      <div className="border-2 border-black p-2 font-mono text-center text-[10px] font-bold bg-gray-50 break-all select-all">
                        {joinLink}
                      </div>
                      <RetroButton
                        onClick={handleCopyLink}
                        color={isCopied ? 'bg-retroGreen' : 'bg-retroCyan'}
                        size="sm"
                        className="w-full text-xs"
                      >
                        <span>{isCopied ? 'COPIED!' : 'COPY LINK'}</span>
                      </RetroButton>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-6">
                    <div className="bg-retroPurple border-4 border-black p-4 retro-shadow-sm flex flex-col gap-3">
                      <h3 className="font-black text-sm uppercase tracking-wide flex items-center gap-2">
                        <Sparkles className="w-4 h-4" /> Start a new session
                      </h3>
                      <p className="text-xs font-mono font-bold leading-relaxed text-gray-700">
                        Create a virtual room, share the room code/QR, and load your interactive dashboard.
                      </p>
                      <RetroButton
                        onClick={handleCreateRoom}
                        color="bg-retroYellow"
                        className="w-full mt-1"
                      >
                        Create Room
                      </RetroButton>
                    </div>
                    <div className="bg-retroCyan border-4 border-black p-4 retro-shadow-sm flex flex-col gap-3">
                      <h3 className="font-black text-sm uppercase tracking-wide flex items-center gap-2">
                        <Users className="w-4 h-4" /> Join an existing session
                      </h3>
                      <form onSubmit={handleJoinRoom} className="flex flex-col gap-2">
                        <input
                          type="text"
                          maxLength={5}
                          value={inputRoomId}
                          onChange={(e) => setInputRoomId(e.target.value.toUpperCase())}
                          placeholder="ENTER 5-LETTER CODE"
                          className="w-full border-4 border-black p-3 font-mono text-center font-black placeholder:text-gray-400 focus:outline-none focus:bg-retroYellow transition-colors text-black"
                        />
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <RetroButton
                            type="submit"
                            color="bg-retroPink"
                            className="w-full"
                          >
                            Join Session
                          </RetroButton>
                          <RetroButton
                            type="button"
                            onClick={() => setShowScanner(true)}
                            color="bg-retroYellow"
                            className="w-full font-black text-xs"
                          >
                            Scan QR 📷
                          </RetroButton>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
                <div className="border-t-4 border-dashed border-black pt-4">
                  <span className="font-mono font-black text-xs uppercase flex items-center gap-1.5 justify-center">
                    <HelpCircle className="w-4 h-4" /> How it works:
                  </span>
                  <ul className="list-disc pl-5 mt-2 font-mono text-[10px] md:text-xs font-bold space-y-1 text-gray-600">
                    <li>Create or join a private virtual couple room.</li>
                    <li>Connect over real-time WebSockets to open your dashboard.</li>
                    <li>Snap splitscreen camera photo strips in the Photobooth.</li>
                    <li>Answer and guess secret questions in the turn-based Quiz!</li>
                  </ul>
                </div>
              </>
            )}
          </div>
        )}

        {/* Nickname Setter Card Screen */}
        {view === 'set-nickname' && (
          <div className="w-full max-w-md bg-white border-4 border-black p-6 md:p-8 retro-shadow flex flex-col gap-6 font-mono text-black">
            <div className="text-center">
              <div className="inline-block bg-retroYellow border-4 border-black p-3 mb-2 rotate-[-2deg] retro-shadow-sm">
                <h2 className="text-2xl font-black uppercase tracking-tight">
                  WHO ARE YOU?
                </h2>
              </div>
              <p className="text-xs font-bold text-gray-500 uppercase mt-1">Set display nickname for game cards</p>
            </div>

            {!hasSubmittedNickname ? (
              <form onSubmit={handleSaveNickname} className="flex flex-col gap-4">
                <div>
                  <label className="text-xs font-black uppercase text-gray-700 block mb-1">
                    Enter display name:
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={nicknameInput}
                    onChange={(e) => setNicknameInput(e.target.value)}
                    required
                    placeholder="e.g. Ylann"
                    className="w-full border-4 border-black p-3 font-mono font-black placeholder:text-gray-400 focus:outline-none focus:bg-retroYellow bg-white text-black"
                  />
                </div>
                <RetroButton type="submit" color="bg-retroCyan" className="w-full">
                  SAVE NICKNAME 💾
                </RetroButton>
              </form>
            ) : (
              <div className="bg-retroCyan/10 border-4 border-black border-dashed p-6 text-center font-bold flex flex-col items-center justify-center gap-3 animate-pulse">
                <div className="bg-retroGreen border-4 border-black p-2 inline-block retro-shadow-sm rotate-[2deg]">
                  <Check className="w-5 h-5 text-black" />
                </div>
                <div>
                  <p className="uppercase text-sm font-black">NICKNAME SECURED!</p>
                  <p className="text-[10px] text-gray-500 uppercase mt-1 leading-snug">
                    Waiting for partner to finish setting their nickname...
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Dashboard Menu */}
        {view === 'dashboard' && (
          <Dashboard
            roomId={roomId}
            role={role}
            socket={socket}
            myNickname={myNickname}
            partnerNickname={partnerNickname}
          />
        )}

        {/* Turn-Based couples quiz game */}
        {view.startsWith('quiz') && (
          <KnowMeQuiz
            roomId={roomId}
            role={role}
            socket={socket}
            view={view}
            quizRoundInfo={quizRoundInfo}
            quizReadiness={quizReadiness}
            quizSelectedRounds={quizSelectedRounds}
            quizPartnerStatus={quizPartnerStatus}
            quizRoundResults={quizRoundResults}
            quizFinalResults={quizFinalResults}
            myNickname={myNickname}
            partnerNickname={partnerNickname}
            creatorNickname={creatorNickname}
            joinerNickname={joinerNickname}
          />
        )}

        {view === 'booth' && (
          <div className="w-full flex flex-col gap-6">
            {errorMsg && (
              <div className="bg-retroPink border-4 border-black p-3 font-mono text-xs font-black flex items-center justify-between retro-shadow">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" />
                  <span>{errorMsg.toUpperCase()}</span>
                </span>
                <button
                  onClick={() => setErrorMsg('')}
                  className="font-black border-2 border-black bg-white px-1.5 py-0.5 text-[10px] active:translate-x-0.5 active:translate-y-0.5"
                >
                  CLOSE
                </button>
              </div>
            )}
            <CameraFeed
              roomId={roomId}
              role={role}
              socket={socket}
              captureRef={captureRef}
              onReady={() => setCameraReady(true)}
              onPeerConnectionChange={(connected) => setPeerConnected(connected)}
            />
            {countdown !== null && (
              <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-center justify-center pointer-events-none select-none">
                <div className="bg-retroYellow border-8 border-black p-8 md:p-12 rotate-[-5deg] retro-shadow-lg flex flex-col items-center">
                  <span className="font-mono text-xs md:text-sm font-black uppercase tracking-widest text-black mb-2 animate-pulse">
                    GET READY!
                  </span>
                  <span className="text-5xl md:text-8xl font-black font-mono tracking-tighter text-black">
                    {countdown}
                  </span>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-retroPurple border-4 border-black p-4 retro-shadow md:col-span-1 flex flex-col justify-between">
                <div className="space-y-2 font-mono text-xs font-bold text-black">
                  <h3 className="font-black text-sm uppercase">SESSION DETAILS</h3>
                  <div>
                    <span className="text-[10px] text-gray-700 block uppercase font-black">PLAYER</span>
                    <span className="bg-white border-2 border-black px-2 py-0.5 text-xs font-black inline-block uppercase mt-1">
                      {myNickname.toUpperCase()} ({role.toUpperCase()})
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-700 block uppercase font-black">ROOM ID</span>
                    <span className="bg-white border-2 border-black px-2 py-0.5 text-xs font-black inline-block mt-1">
                      {roomId}
                    </span>
                  </div>
                </div>
                <div className="text-[9px] font-mono font-black text-gray-500 mt-4 leading-tight uppercase">
                  📸 Camera feeds are processed 100% locally on your devices.
                </div>
              </div>
              <div className="bg-white border-4 border-black p-6 retro-shadow md:col-span-2 flex flex-col justify-between gap-6">
                <div>
                  <h3 className="font-black font-mono text-sm uppercase tracking-wide">
                    SHOOT ROOM STATUS
                  </h3>
                  <div className="flex gap-4 mt-2 font-mono text-xs font-bold">
                    <span className="flex items-center gap-1">
                      <span className={`w-3.5 h-3.5 border-2 border-black inline-block ${cameraReady ? 'bg-retroGreen' : 'bg-retroPink'}`} />
                      CAMERA: {cameraReady ? 'ON' : 'OFF'}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className={`w-3.5 h-3.5 border-2 border-black inline-block ${peerConnected ? 'bg-retroGreen' : 'bg-retroPink'}`} />
                      {partnerNickname.toUpperCase()}: {peerConnected ? 'CONNECTED' : 'AWAY'}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <span className="font-mono text-[10px] font-black uppercase text-gray-500">
                    SHOTS CAPTURED ({pairedCaptures.filter(c => c !== null).length} / 6)
                  </span>
                  <div className="grid grid-cols-6 gap-2 border-4 border-black p-2 bg-gray-50">
                    {Array.from({ length: 6 }).map((_, index) => {
                      const cap = pairedCaptures[index];
                      return (
                        <div
                          key={index}
                          className="aspect-[4/3] border-2 border-black relative overflow-hidden bg-gray-200 flex items-center justify-center"
                        >
                          {cap ? (
                            <div className="flex w-full h-full relative">
                              <img src={cap.creatorImage} alt="" className="w-1/2 h-full object-cover border-r border-black" />
                              <img src={cap.joinerImage} alt="" className="w-1/2 h-full object-cover" />
                            </div>
                          ) : (
                            <span className="font-mono text-[9px] font-black">{index + 1}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-4">
                  <RetroButton
                    onClick={triggerSnap}
                    color="bg-retroCyan"
                    disabled={!peerConnected || !cameraReady || countdown !== null}
                    className="flex-1"
                  >
                    <span className="flex items-center justify-center gap-2">
                      <Camera className="w-5 h-5" /> SNAP PHOTO ({currentCaptureIndex}/6)
                    </span>
                  </RetroButton>
                  <RetroButton
                    onClick={handleGoToSelection}
                    color="bg-retroPurple"
                    disabled={pairedCaptures.filter(c => c !== null).length < 4}
                    className="flex-1"
                  >
                    <span>SELECT PHOTOS &gt;&gt;</span>
                  </RetroButton>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'selection' && (
          <Selection
            roomId={roomId}
            pairedCaptures={pairedCaptures}
            selections={selections}
            socket={socket}
            isLeader={role === 'creator'}
          />
        )}

        {view === 'output' && (
          <StripCanvas
            roomId={roomId}
            selections={selections}
            pairedCaptures={pairedCaptures}
            socket={socket}
          />
        )}

      </main>

      <footer className="bg-black text-white text-center py-4 font-mono text-[10px] font-black tracking-widest border-t-4 border-black select-none">
        @ylann_sldn 2026 // RAW HIGH-CONTRAST NEUBRUTALIST PHOTOGRAPHY
      </footer>
    </div>
  );
}

export default App;
