import React, { useState, useEffect } from 'react';
import { Sparkles, HelpCircle, Check, Users, AlertTriangle, QrCode } from 'lucide-react';
import RetroButton from './components/RetroButton';
import QrScanner from './components/QrScanner';
import Dashboard from './components/Dashboard';
import { socket } from './utils/socket';

function App() {
  const [roomId, setRoomId] = useState('');
  const [role, setRole] = useState(null);
  const [view, setView] = useState('welcome');
  const [roomUsers, setRoomUsers] = useState([]);
  const [nicknameInput, setNicknameInput] = useState('');
  const [hasSubmittedNickname, setHasSubmittedNickname] = useState(false);
  const [serverLocalIp, setServerLocalIp] = useState('');

  // Login States
  const [inputRoomId, setInputRoomId] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [peerConnected, setPeerConnected] = useState(false);

  // Check URL query parameters for auto-joining room code
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setInputRoomId(roomParam.toUpperCase());
    }
  }, []);

  useEffect(() => {
    socket.connect();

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
      setView('set-nickname');
      setErrorMsg('');
    });

    socket.on('room-ready', () => {
      setPeerConnected(true);
      setView('set-nickname');
    });

    socket.on('initiate-webrtc', () => {
      setPeerConnected(true);
    });

    socket.on('peer-disconnected', () => {
      setPeerConnected(false);
      setRoomUsers([]);
      setHasSubmittedNickname(false);
      setNicknameInput('');
      setView('welcome');
    });

    socket.on('users-updated', ({ users }) => {
      setRoomUsers(users);
    });

    socket.on('navigate-to', ({ view }) => {
      setView(view);
    });

    socket.on('error-msg', ({ message }) => {
      setErrorMsg(message);
    });

    return () => {
      socket.off('room-created');
      socket.off('room-joined');
      socket.off('room-ready');
      socket.off('initiate-webrtc');
      socket.off('peer-disconnected');
      socket.off('users-updated');
      socket.off('navigate-to');
      socket.off('error-msg');
    };
  }, []);

  useEffect(() => {
    socket.roomId = roomId;
  }, [roomId]);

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

  const handleSaveNickname = (e) => {
    e.preventDefault();
    if (!nicknameInput.trim()) return;
    setHasSubmittedNickname(true);
    socket.emit('set-nickname', { roomId, nickname: nicknameInput.trim() });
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

  const myUser = roomUsers.find(u => u.id === socket.id);
  const partnerUser = roomUsers.find(u => u.id !== socket.id);
  const myNickname = myUser?.nickname || (role === 'creator' ? 'Creator' : 'Joiner');
  const partnerNickname = partnerUser?.nickname || (role === 'creator' ? 'Joiner' : 'Creator');

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <div className="bg-black text-retroYellow py-2 font-mono text-xs md:text-sm font-bold border-b-4 border-black overflow-hidden relative select-none">
        <div className="flex gap-12 justify-center">
          <span>★ LDR COUPLES HUB ★ CONNECT & PLAY SYNCHRONIZED ACTIVITIES</span>
        </div>
      </div>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 flex flex-col items-center justify-center relative">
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
                        Create a virtual room, share the room code, and load your interactive dashboard.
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
              </>
            )}
          </div>
        )}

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

        {view === 'dashboard' && (
          <Dashboard
            roomId={roomId}
            role={role}
            socket={socket}
            myNickname={myNickname}
            partnerNickname={partnerNickname}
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
