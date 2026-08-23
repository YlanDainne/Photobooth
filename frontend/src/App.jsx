import React, { useState, useEffect } from 'react';
import { Sparkles, HelpCircle, Check, Users } from 'lucide-react';
import RetroButton from './components/RetroButton';

// Mock socket client shell for compile verification (actual client file added in API Integration commit)
const socket = {
  connect: () => {},
  on: (event, callback) => {},
  off: (event) => {},
  emit: (event, data) => {},
  id: 'temp-id'
};

function App() {
  const [roomId, setRoomId] = useState('');
  const [role, setRole] = useState(null);
  const [view, setView] = useState('welcome');
  const [roomUsers, setRoomUsers] = useState([]);
  const [nicknameInput, setNicknameInput] = useState('');
  const [hasSubmittedNickname, setHasSubmittedNickname] = useState(false);
  const [serverLocalIp, setServerLocalIp] = useState('');

  useEffect(() => {
    socket.connect();

    socket.on('room-created', ({ roomId, localIp }) => {
      setRoomId(roomId);
      setServerLocalIp(localIp || '');
      setRole('creator');
      setView('welcome');
    });

    socket.on('users-updated', ({ users }) => {
      setRoomUsers(users);
    });

    socket.on('navigate-to', ({ view }) => {
      setView(view);
    });

    return () => {
      socket.off('room-created');
      socket.off('users-updated');
      socket.off('navigate-to');
    };
  }, []);

  const handleCreateRoom = () => {
    socket.emit('create-room');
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

  const joinLink = getDynamicJoinLink();

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <div className="bg-black text-retroYellow py-2 font-mono text-xs md:text-sm font-bold border-b-4 border-black overflow-hidden relative select-none">
        <div className="flex gap-12 justify-center">
          <span>★ LDR COUPLES HUB ★ CONNECT & PLAY SYNCHRONIZED ACTIVITIES</span>
        </div>
      </div>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 flex flex-col items-center justify-center relative">
        {view === 'welcome' && (
          <div className="w-full max-w-md bg-white border-4 border-black p-6 md:p-8 retro-shadow flex flex-col gap-6">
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

            {roomId ? (
              <div className="flex flex-col gap-5">
                <div className="bg-retroPurple border-4 border-black p-4 text-center retro-shadow-sm">
                  <span className="bg-white border-2 border-black px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wide">LOBBY HOST</span>
                  <h3 className="font-mono font-black text-sm uppercase mt-2">AWAITING PARTNER...</h3>
                  <p className="text-[10px] text-gray-600 mt-1 font-bold">Your partner should join Room {roomId}</p>
                </div>
                <div className="border-t-4 border-black border-dashed pt-4 flex flex-col gap-2">
                  <span className="text-[10px] font-black text-gray-500 uppercase text-center block">Copy Join Link:</span>
                  <div className="border-2 border-black p-2 font-mono text-center text-[10px] font-bold bg-gray-50 break-all select-all">
                    {joinLink}
                  </div>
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
              </div>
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
      </main>

      <footer className="bg-black text-white text-center py-4 font-mono text-[10px] font-black tracking-widest border-t-4 border-black select-none">
        @ylann_sldn 2026 // RAW HIGH-CONTRAST NEUBRUTALIST PHOTOGRAPHY
      </footer>
    </div>
  );
}

export default App;
