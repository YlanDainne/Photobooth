import React from 'react';
import { Camera, HelpCircle, Swords, Users, Sparkles } from 'lucide-react';
import RetroButton from './RetroButton';

const Dashboard = ({ roomId, role, socket, myNickname, partnerNickname }) => {
  const handleFeatureSelect = (feature) => {
    socket.emit('request-feature', { roomId, feature });
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-8">
      {/* Dynamic Header */}
      <div className="bg-retroYellow border-4 border-black p-6 md:p-8 rotate-[-1deg] retro-shadow text-black">
        <div className="flex items-center gap-3 mb-2">
          <Sparkles className="w-8 h-8 fill-current text-black animate-pulse" />
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter">
            {myNickname.toUpperCase()} & {partnerNickname.toUpperCase()}'S HUB
          </h1>
        </div>
        <p className="font-mono text-sm md:text-md font-bold mt-1 max-w-2xl leading-relaxed">
          Welcome to your private virtual space. Choose a synchronized activity to play together in real-time!
        </p>
        <div className="flex gap-4 mt-4 font-mono text-xs font-black">
          <span className="bg-white border-2 border-black px-2.5 py-1 flex items-center gap-1.5 retro-shadow-sm">
            <Users className="w-4 h-4" /> {partnerNickname.toLowerCase()} is online
          </span>
          <span className="bg-retroCyan border-2 border-black px-2.5 py-1 flex items-center gap-1.5 retro-shadow-sm">
            ROOM ID: {roomId}
          </span>
        </div>
      </div>

      {/* Grid of features */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* Feature 1: Photobooth */}
        <div 
          onClick={() => handleFeatureSelect('photobooth')}
          className="bg-white border-4 border-black p-6 retro-shadow flex flex-col justify-between gap-6 cursor-pointer hover:scale-[1.02] active:scale-[0.99] transition-all group"
        >
          <div className="space-y-4">
            <div className="bg-retroCyan border-4 border-black p-4 inline-block retro-shadow-sm group-hover:rotate-6 transition-transform">
              <Camera className="w-10 h-10 text-black" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight">
                PHOTO BOOTH
              </h2>
              <p className="font-mono text-xs md:text-sm font-bold text-gray-600 mt-2 leading-snug">
                Take synced splitscreen captures in real-time. Stitch 4 shots into a vertical souvenir photostrip.
              </p>
            </div>
          </div>
          <RetroButton 
            onClick={() => handleFeatureSelect('photobooth')}
            color="bg-retroCyan" 
            className="w-full text-xs font-black"
            size="sm"
          >
            ENTER BOOTH 📸
          </RetroButton>
        </div>

        {/* Feature 2: Know Me Quiz */}
        <div 
          onClick={() => handleFeatureSelect('quiz')}
          className="bg-white border-4 border-black p-6 retro-shadow flex flex-col justify-between gap-6 cursor-pointer hover:scale-[1.02] active:scale-[0.99] transition-all group"
        >
          <div className="space-y-4">
            <div className="bg-retroPurple border-4 border-black p-4 inline-block retro-shadow-sm group-hover:rotate-[-6deg] transition-transform">
              <HelpCircle className="w-10 h-10 text-black" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight">
                KNOW ME QUIZ
              </h2>
              <p className="font-mono text-xs md:text-sm font-bold text-gray-600 mt-2 leading-snug">
                A turn-based couples game. Answer secret questions and guess your partner's exact inputs to score!
              </p>
            </div>
          </div>
          <RetroButton 
            onClick={() => handleFeatureSelect('quiz')}
            color="bg-retroPurple" 
            className="w-full text-xs font-black"
            size="sm"
          >
            START QUIZ 🧠
          </RetroButton>
        </div>

        {/* Feature 3: IQ Duel (Locked) */}
        <div className="bg-gray-150 border-4 border-black p-6 retro-shadow flex flex-col justify-between gap-6 relative overflow-hidden select-none opacity-85">
          {/* Angled SOON Banner */}
          <div className="absolute top-6 right-[-32px] bg-retroPink text-black font-black font-mono border-y-4 border-black text-[10px] uppercase py-1 px-10 rotate-[35deg] tracking-widest text-center shadow-md">
            COMING SOON
          </div>

          <div className="space-y-4">
            <div className="bg-gray-300 border-4 border-black p-4 inline-block retro-shadow-sm">
              <Swords className="w-10 h-10 text-gray-500" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-gray-500">
                IQ DUEL
              </h2>
              <p className="font-mono text-xs md:text-sm font-bold text-gray-400 mt-2 leading-snug">
                Fast-paced mental puzzles to prove once and for all who has the superior LDR brain capacity.
              </p>
            </div>
          </div>
          
          <RetroButton 
            disabled={true}
            color="bg-gray-200" 
            className="w-full text-xs font-black border-dashed opacity-50"
            size="sm"
          >
            LOCKED 🔒
          </RetroButton>
        </div>

      </div>

      {/* Retro brand message footer box */}
      <div className="bg-white border-4 border-black p-4 font-mono text-center font-bold text-xs retro-shadow">
        💡 TIP: Use the menu to transition between views. Changes are fully synchronized on both partner screens.
      </div>
    </div>
  );
};

export default Dashboard;
