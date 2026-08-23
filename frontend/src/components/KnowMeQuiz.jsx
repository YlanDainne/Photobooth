import React, { useState, useEffect } from 'react';
import RetroButton from './RetroButton';
import { HelpCircle, Brain, Trophy, ChevronRight, Check, X, ShieldAlert, Award } from 'lucide-react';

const getCompatibilityDetails = (percentage) => {
  if (percentage === 100) {
    return {
      colorClass: 'bg-retroGreen',
      rating: 'SOULMATES / TELEPATHIC 🔮',
      jokes: [
        "Okay, stop cheating. Either you're psychic, or you're sitting in the same room looking at each other's screens!",
        "A perfect 100%! You are officially one soul in two bodies. Or you've just stalked them very, very well.",
        "Mind readers! You two should start a telepathic circus act. Absolute perfection."
      ]
    };
  } else if (percentage >= 80) {
    return {
      colorClass: 'bg-retroCyan',
      rating: 'NEARLY MIND READERS 🧠',
      jokes: [
        "Wow, are you guys sharing a brain? This is getting creepy (in a good way).",
        "You two are basically the same person at this point. Do you wear matching outfits too?",
        "Impressive! You know them like the back of your hand. Or at least like the back of your phone.",
        "You're in the danger zone of being able to order food for them without asking. Use this power wisely."
      ]
    };
  } else if (percentage >= 50) {
    return {
      colorClass: 'bg-retroYellow',
      rating: 'IN HARMONY 🎶',
      jokes: [
        "You guys are definitely on the same page. Maybe not the same paragraph, but the same page!",
        "Pretty solid! You know enough to avoid the major arguments, but still keep the mystery alive.",
        "Nice job! You two are in sync. Keep it up and you might start finishing each other's... sentences (or sandwiches).",
        "A very respectable score. You know their quirks, but you're still surprised when they do something weird."
      ]
    };
  } else if (percentage >= 20) {
    return {
      colorClass: 'bg-retroPurple/30',
      rating: 'ROOM FOR IMPROVEMENT 🚧',
      jokes: [
        "You have some work to do. Maybe start by asking what their favorite color is.",
        "Not quite telepathic yet. Try talking to each other instead of just sending memes.",
        "Well, at least you have things to talk about on your next date! Because clearly, you don't know them.",
        "A decent effort, but if they were a bank vault, you'd be locked out for too many incorrect attempts."
      ]
    };
  } else {
    return {
      colorClass: 'bg-retroPink/30',
      rating: 'DANGER ZONE / STRANGERS 🚨',
      jokes: [
        "Are you sure you guys are dating? Maybe it's time to check if you're actually in a simulation.",
        "Do you even know their last name? Maybe you need a new partner... or a very long conversation.",
        "Oof. You two are like water and oil. Or pineapple and pizza. Fascinating, but potentially illegal.",
        "Plot twist: You're actually talking to a random stranger on the internet."
      ]
    };
  }
};

const KnowMeQuiz = ({
  roomId,
  role,
  socket,
  view,
  quizRoundInfo,
  quizReadiness,
  quizSelectedRounds,
  quizPartnerStatus,
  quizRoundResults,
  quizFinalResults,
  myNickname,
  partnerNickname,
  creatorNickname,
  joinerNickname
}) => {
  const [localInput, setLocalInput] = useState('');
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [waitingForNext, setWaitingForNext] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Reset inputs when round changes
  useEffect(() => {
    setLocalInput('');
    setHasSubmitted(false);
    setWaitingForNext(false);
    setToastMsg('');
  }, [quizRoundInfo.roundIndex]);

  // Actions
  const handleSelectRounds = (rounds) => {
    if (role === 'creator') {
      socket.emit('quiz-select-rounds', { roomId, rounds });
    }
  };

  const handleReadyToggle = () => {
    socket.emit('quiz-player-ready', { roomId });
  };

  const handleSubmitAnswer = (e) => {
    e.preventDefault();
    if (!localInput.trim()) return;
    
    if (hasSubmitted) {
      setToastMsg('SUCCESS: ANSWER UPDATED!');
      const timer = setTimeout(() => setToastMsg(''), 2500);
    }

    setHasSubmitted(true);
    socket.emit('quiz-submit-answer', {
      roomId,
      roundIndex: quizRoundInfo.roundIndex,
      answer: localInput.trim()
    });
    setLocalInput('');
  };

  const handleSubmitGuess = (e) => {
    e.preventDefault();
    if (!localInput.trim()) return;

    if (hasSubmitted) {
      setToastMsg('SUCCESS: GUESS UPDATED!');
      const timer = setTimeout(() => setToastMsg(''), 2500);
    }

    setHasSubmitted(true);
    socket.emit('quiz-submit-guess', {
      roomId,
      roundIndex: quizRoundInfo.roundIndex,
      guess: localInput.trim()
    });
    setLocalInput('');
  };

  const handleNextRound = () => {
    setWaitingForNext(true);
    socket.emit('quiz-next-round', { roomId });
  };

  const handleReturnToDashboard = () => {
    socket.emit('request-dashboard', { roomId });
  };

  // Check if I am ready in the setup view
  const myReadiness = quizReadiness.find(u => u.id === socket.id);
  const isIReady = myReadiness ? myReadiness.ready : false;

  // Check if partner is ready in the setup view
  const partnerReadiness = quizReadiness.find(u => u.id !== socket.id);
  const isPartnerReady = partnerReadiness ? partnerReadiness.ready : false;

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6 font-mono text-black">

      {/* ========================================================
          1. QUIZ SETUP / LOBBY SCREEN
          ======================================================== */}
      {view === 'quiz-setup' && (
        <div className="bg-white border-4 border-black p-6 md:p-8 retro-shadow flex flex-col gap-6">
          <div className="text-center">
            <div className="inline-block bg-retroPurple border-4 border-black p-3 mb-2 rotate-[-2deg] retro-shadow-sm">
              <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tight flex items-center gap-2">
                <Brain className="w-6 h-6" /> KNOW ME QUIZ SETUP
              </h2>
            </div>
            <p className="text-xs font-bold text-gray-500 uppercase mt-1">LDR COUPLES Trivia Duel</p>
          </div>

          {/* Round settings (Creator only) */}
          <div className="bg-retroYellow border-4 border-black p-4 retro-shadow-sm flex flex-col gap-2">
            <h3 className="font-black text-sm uppercase">Round Length Settings</h3>
            <p className="text-xs font-bold text-gray-700 leading-tight">
              {role === 'creator'
                ? "Select how many questions you want to play for this game session:"
                : "Awaiting host to select game round length:"}
            </p>
            <div className="flex gap-4 mt-2">
              {[5, 10].map((r) => (
                <button
                  key={r}
                  disabled={role !== 'creator'}
                  onClick={() => handleSelectRounds(r)}
                  className={`
                    flex-1 border-4 border-black py-2.5 font-mono text-lg font-black uppercase transition-all duration-75
                    ${quizSelectedRounds === r
                      ? 'bg-retroCyan translate-x-[2px] translate-y-[2px] shadow-none'
                      : 'bg-white shadow-retroSm hover:scale-[1.01] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'}
                    ${role !== 'creator' ? 'opacity-85 cursor-not-allowed' : 'cursor-pointer'}
                  `}
                >
                  {r} Rounds
                </button>
              ))}
            </div>
          </div>

          {/* Player Readiness Grid */}
          <div className="grid grid-cols-2 gap-4">
            {/* YOU CARD */}
            <div className={`border-4 border-black p-4 text-center retro-shadow-sm ${isIReady ? 'bg-retroGreen/20' : 'bg-retroPink/10'}`}>
              <span className="text-xs font-black uppercase block text-gray-500">PLAYER (YOU)</span>
              <span className="text-lg font-black uppercase block mt-1">{myNickname}</span>
              <span className={`inline-block border-2 border-black font-black text-xs px-2.5 py-0.5 mt-3 uppercase ${isIReady ? 'bg-retroGreen' : 'bg-retroPink'}`}>
                {isIReady ? 'READY!' : 'NOT READY'}
              </span>
            </div>

            {/* PARTNER CARD */}
            <div className={`border-4 border-black p-4 text-center retro-shadow-sm ${isPartnerReady ? 'bg-retroGreen/20' : 'bg-retroPink/10'}`}>
              <span className="text-xs font-black uppercase block text-gray-500">PARTNER</span>
              <span className="text-lg font-black uppercase block mt-1">{partnerNickname}</span>
              <span className={`inline-block border-2 border-black font-black text-xs px-2.5 py-0.5 mt-3 uppercase ${isPartnerReady ? 'bg-retroGreen' : 'bg-retroPink'}`}>
                {isPartnerReady ? 'READY!' : 'NOT READY'}
              </span>
            </div>
          </div>

          {/* Lobby Actions */}
          <div className="flex gap-4 mt-2">
            <RetroButton
              onClick={handleReadyToggle}
              color={isIReady ? 'bg-retroPink' : 'bg-retroGreen'}
              className="flex-1"
            >
              {isIReady ? '❌ UNREADY' : '✅ I AM READY'}
            </RetroButton>

            <RetroButton
              onClick={handleReturnToDashboard}
              color="bg-white"
              className="flex-1"
            >
              MENU HUB
            </RetroButton>
          </div>
        </div>
      )}

      {/* ========================================================
          2. PHASE 1: SECRET SETUP INPUT ANSWER
          ======================================================== */}
      {view === 'quiz-secret' && (
        <div className="bg-white border-4 border-black p-6 md:p-8 retro-shadow flex flex-col gap-6">
          {/* Header Progress */}
          <div className="flex items-center justify-between border-b-4 border-black pb-3 font-bold text-xs uppercase text-gray-500">
            <span>ROUND {quizRoundInfo.roundIndex + 1} OF {quizRoundInfo.totalRounds}</span>
            <span className="bg-retroPurple text-black border-2 border-black px-2 py-0.5 text-[10px] font-black">PHASE 1: SECRET ANSWER</span>
          </div>

          {/* Question Display */}
          <div className="bg-retroPurple border-4 border-black p-5 text-center retro-shadow-sm">
            <span className="text-[10px] bg-white border-2 border-black px-2 py-0.5 font-black uppercase">THE QUESTION</span>
            <p className="text-md md:text-xl font-black uppercase leading-tight mt-3">
              "{quizRoundInfo.question}"
            </p>
          </div>

          {/* Text Form */}
          {!hasSubmitted ? (
            <form onSubmit={handleSubmitAnswer} className="flex flex-col gap-3">
              <label className="text-xs font-black uppercase text-gray-500 block">
                Type your actual, honest answer:
              </label>
              <input
                type="text"
                value={localInput}
                onChange={(e) => setLocalInput(e.target.value)}
                placeholder="Type your response here..."
                required
                className="w-full border-4 border-black p-3.5 font-bold focus:outline-none focus:bg-retroYellow transition-colors text-lg"
              />
              <RetroButton type="submit" color="bg-retroCyan" className="w-full mt-1">
                Lock in My Answer 🔒
              </RetroButton>
            </form>
          ) : (
            <div className="bg-retroCyan/10 border-4 border-black border-dashed p-6 text-center font-bold flex flex-col items-center justify-center gap-4">
              <div className="bg-retroGreen border-4 border-black p-3 inline-block retro-shadow-sm rotate-[2deg]">
                <Check className="w-7 h-7 text-black" />
              </div>
              <div className="space-y-1">
                <p className="uppercase text-lg font-black tracking-tight">ANSWER LOCKED IN!</p>
                <p className="font-mono text-xs text-gray-500 font-bold uppercase leading-snug">
                  {quizPartnerStatus === 'submitted-answer' 
                    ? "Partner submitted! Syncing transition..." 
                    : `Waiting for ${partnerNickname} to finish typing their secret response...`}
                </p>
              </div>

              <form onSubmit={handleSubmitAnswer} className="w-full border-t-4 border-black border-dashed pt-4 flex flex-col gap-2 text-left mt-1">
                {toastMsg && (
                  <div className="bg-retroGreen border-4 border-black p-2 font-mono text-[10px] font-black text-black retro-shadow-sm text-center uppercase mb-1.5 animate-pulse">
                    {toastMsg}
                  </div>
                )}
                <label className="text-xs font-black uppercase text-gray-700 block">
                  Modify Your Answer:
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={localInput}
                    onChange={(e) => setLocalInput(e.target.value)}
                    required
                    className="flex-1 border-4 border-black p-2.5 font-mono font-bold focus:outline-none focus:bg-retroYellow bg-white text-black text-sm"
                  />
                  <RetroButton type="submit" color="bg-retroYellow" size="sm" className="whitespace-nowrap font-black">
                    SUBMIT
                  </RetroButton>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          3. PHASE 2: GUESSING ROUND SCREEN
          ======================================================== */}
      {view === 'quiz-guessing' && (
        <div className="bg-white border-4 border-black p-6 md:p-8 retro-shadow flex flex-col gap-6">
          {/* Header Progress */}
          <div className="flex items-center justify-between border-b-4 border-black pb-3 font-bold text-xs uppercase text-gray-500">
            <span>ROUND {quizRoundInfo.roundIndex + 1} OF {quizRoundInfo.totalRounds}</span>
            <span className="bg-retroPink text-black border-2 border-black px-2 py-0.5 text-[10px] font-black">PHASE 2: THE GUESS</span>
          </div>

          {/* Question Display */}
          <div className="bg-retroPink border-4 border-black p-5 text-center retro-shadow-sm">
            <span className="text-[10px] bg-white border-2 border-black px-2 py-0.5 font-black uppercase">THE QUESTION</span>
            <p className="text-md md:text-xl font-black uppercase leading-tight mt-3">
              "{quizRoundInfo.question}"
            </p>
          </div>

          {/* Text Form */}
          {!hasSubmitted ? (
            <form onSubmit={handleSubmitGuess} className="flex flex-col gap-3">
              <label className="text-xs font-black uppercase text-gray-500 block">
                Guess your partner's actual answer:
              </label>
              <input
                type="text"
                value={localInput}
                onChange={(e) => setLocalInput(e.target.value)}
                placeholder="What did they write?"
                required
                className="w-full border-4 border-black p-3.5 font-bold focus:outline-none focus:bg-retroYellow transition-colors text-lg"
              />
              <RetroButton type="submit" color="bg-retroCyan" className="w-full mt-1">
                Lock in My Guess 🔍
              </RetroButton>
            </form>
          ) : (
            <div className="bg-retroCyan/10 border-4 border-black border-dashed p-6 text-center font-bold flex flex-col items-center justify-center gap-4">
              <div className="bg-retroGreen border-4 border-black p-3 inline-block retro-shadow-sm rotate-[-2deg]">
                <Check className="w-7 h-7 text-black" />
              </div>
              <div className="space-y-1">
                <p className="uppercase text-lg font-black tracking-tight">GUESS LOCKED IN!</p>
                <p className="font-mono text-xs text-gray-500 font-bold uppercase leading-snug">
                  {quizPartnerStatus === 'submitted-guess'
                    ? "Partner submitted! Syncing results..."
                    : `Waiting for ${partnerNickname} to finish guessing your response...`}
                </p>
              </div>

              <form onSubmit={handleSubmitGuess} className="w-full border-t-4 border-black border-dashed pt-4 flex flex-col gap-2 text-left mt-1">
                {toastMsg && (
                  <div className="bg-retroGreen border-4 border-black p-2 font-mono text-[10px] font-black text-black retro-shadow-sm text-center uppercase mb-1.5 animate-pulse">
                    {toastMsg}
                  </div>
                )}
                <label className="text-xs font-black uppercase text-gray-700 block">
                  Make a Guess:
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={localInput}
                    onChange={(e) => setLocalInput(e.target.value)}
                    required
                    className="flex-1 border-4 border-black p-2.5 font-mono font-bold focus:outline-none focus:bg-retroYellow bg-white text-black text-sm"
                  />
                  <RetroButton type="submit" color="bg-retroYellow" size="sm" className="whitespace-nowrap font-black">
                    SUBMIT
                  </RetroButton>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          4. ROUND SUMMARY / RESULTS SCREEN
          ======================================================== */}
      {view === 'quiz-summary' && quizRoundResults && (
        <div className="bg-white border-4 border-black p-6 md:p-8 retro-shadow flex flex-col gap-6">
          {/* Header Progress */}
          <div className="flex items-center justify-between border-b-4 border-black pb-3 font-bold text-xs uppercase text-gray-500">
            <span>ROUND {quizRoundResults.roundIndex + 1} RESOLUTION</span>
            <span className="bg-retroYellow text-black border-2 border-black px-2 py-0.5 text-[10px] font-black">ROUND RESULTS</span>
          </div>

          {/* Question Display */}
          <div className="bg-white border-4 border-black p-4 text-center retro-shadow-sm">
            <span className="text-[10px] bg-retroYellow border-2 border-black px-2 py-0.5 font-black uppercase">THE QUESTION</span>
            <p className="text-sm md:text-md font-black uppercase leading-tight mt-2.5">
              "{quizRoundResults.question}"
            </p>
          </div>

          {/* Side-by-side results comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Creator grading card (creatorNickname's Guess) */}
            <div className={`
              border-4 border-black p-4 flex flex-col justify-between gap-4 retro-shadow-sm
              ${quizRoundResults.creatorCorrect ? 'bg-retroGreen/20' : 'bg-retroPink/25'}
            `}>
              <div className="space-y-2">
                <span className="text-[9px] bg-black text-white px-1.5 py-0.5 font-black uppercase">
                  {creatorNickname.toUpperCase()}'S GUESS
                </span>

                {/* Real Answer to Guess */}
                <div className="bg-white border-2 border-black p-2 retro-shadow-sm">
                  <span className="text-[8px] text-gray-500 uppercase block font-black">WORD TO GUESS ({joinerNickname.toUpperCase()}'S ACTUAL ANSWER)</span>
                  <span className="text-sm font-black uppercase break-words">{quizRoundResults.joinerAnswer}</span>
                </div>

                {/* Guess */}
                <div className="bg-white border-2 border-black p-2 retro-shadow-sm">
                  <span className="text-[8px] text-gray-500 uppercase block font-black">{creatorNickname.toUpperCase()}'S GUESS</span>
                  <span className="text-sm font-black uppercase break-words">{quizRoundResults.creatorGuess}</span>
                </div>
              </div>

              {/* Status Badge */}
              <div className="flex items-center gap-1.5 border-2 border-black bg-white px-2 py-1 font-black text-xs uppercase self-start retro-shadow-sm">
                {quizRoundResults.creatorCorrect ? (
                  <span className="text-retroGreen flex items-center gap-1"><Check className="w-4 h-4" /> MATCHED (+1 PT)</span>
                ) : (
                  <span className="text-retroPink flex items-center gap-1"><X className="w-4 h-4" /> MISSED (0 PT)</span>
                )}
              </div>
            </div>

            {/* Joiner grading card (joinerNickname's Guess) */}
            <div className={`
              border-4 border-black p-4 flex flex-col justify-between gap-4 retro-shadow-sm
              ${quizRoundResults.joinerCorrect ? 'bg-retroGreen/20' : 'bg-retroPink/25'}
            `}>
              <div className="space-y-2">
                <span className="text-[9px] bg-black text-white px-1.5 py-0.5 font-black uppercase">
                  {joinerNickname.toUpperCase()}'S GUESS
                </span>

                {/* Real Answer to Guess */}
                <div className="bg-white border-2 border-black p-2 retro-shadow-sm">
                  <span className="text-[8px] text-gray-500 uppercase block font-black">WORD TO GUESS ({creatorNickname.toUpperCase()}'S ACTUAL ANSWER)</span>
                  <span className="text-sm font-black uppercase break-words">{quizRoundResults.creatorAnswer}</span>
                </div>

                {/* Guess */}
                <div className="bg-white border-2 border-black p-2 retro-shadow-sm">
                  <span className="text-[8px] text-gray-500 uppercase block font-black">{joinerNickname.toUpperCase()}'S GUESS</span>
                  <span className="text-sm font-black uppercase break-words">{quizRoundResults.joinerGuess}</span>
                </div>
              </div>

              {/* Status Badge */}
              <div className="flex items-center gap-1.5 border-2 border-black bg-white px-2 py-1 font-black text-xs uppercase self-start retro-shadow-sm">
                {quizRoundResults.joinerCorrect ? (
                  <span className="text-retroGreen flex items-center gap-1"><Check className="w-4 h-4" /> MATCHED (+1 PT)</span>
                ) : (
                  <span className="text-retroPink flex items-center gap-1"><X className="w-4 h-4" /> MISSED (0 PT)</span>
                )}
              </div>
            </div>

          </div>

          {/* Current Score display bar */}
          <div className="bg-retroCyan border-4 border-black p-3 retro-shadow-sm flex items-center justify-between font-black text-xs uppercase">
            <span>CURRENT SCORE:</span>
            <div className="flex gap-4">
              <span className="bg-white border-2 border-black px-2 py-0.5">{creatorNickname.toUpperCase()}: {quizRoundResults.scores.creator} PTS</span>
              <span className="bg-white border-2 border-black px-2 py-0.5">{joinerNickname.toUpperCase()}: {quizRoundResults.scores.joiner} PTS</span>
            </div>
          </div>

          {/* Next round trigger button */}
          {!waitingForNext ? (
            <RetroButton onClick={handleNextRound} color="bg-retroGreen" className="w-full">
              <span className="flex items-center justify-center gap-1.5">
                {quizRoundResults.roundIndex + 1 < quizRoundInfo.totalRounds
                  ? 'CONTINUE TO NEXT ROUND'
                  : 'PROCEED TO FINAL SCOREBOARD'}
                <ChevronRight className="w-5 h-5" />
              </span>
            </RetroButton>
          ) : (
            <div className="bg-gray-100 border-4 border-black border-dashed p-4 text-center font-bold text-xs uppercase animate-pulse">
              Awaiting partner to click proceed... 🚀
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          5. FINAL SCOREBOARD / GAME OVER SCREEN
          ======================================================== */}
      {view === 'quiz-results' && quizFinalResults && (
        <div className="bg-white border-4 border-black p-6 md:p-8 retro-shadow flex flex-col gap-6">
          <div className="text-center">
            <div className="inline-block bg-retroYellow border-4 border-black p-3 rotate-[-3deg] retro-shadow-sm">
              <h2 className="text-3xl font-black uppercase tracking-tight flex items-center justify-center gap-2">
                <Trophy className="w-8 h-8 fill-current text-black" /> GAME OVER!
              </h2>
            </div>
          </div>

          {/* Winner announcement overlay */}
          <div className="bg-retroPurple border-4 border-black p-5 text-center retro-shadow-sm">
            <span className="text-[10px] bg-white border-2 border-black px-2 py-0.5 font-black uppercase">THE RESOLUTION</span>
            <h3 className="text-xl md:text-2xl font-black uppercase mt-3">
              {quizFinalResults.winner === 'draw' && "🤝 IT'S A PERFECT DRAW!"}
              {quizFinalResults.winner === 'creator' && (
                role === 'creator' ? `🏆 YOU CONQUERED THE DUEL, ${myNickname.toUpperCase()}!` : `💀 ${creatorNickname.toUpperCase()} CLAIMS VICTORY!`
              )}
              {quizFinalResults.winner === 'joiner' && (
                role === 'joiner' ? `🏆 YOU CONQUERED THE DUEL, ${myNickname.toUpperCase()}!` : `💀 ${joinerNickname.toUpperCase()} CLAIMS VICTORY!`
              )}
            </h3>
            <p className="text-xs font-bold text-gray-600 mt-2 font-mono leading-tight">
              {quizFinalResults.winner === 'draw'
                ? "You both know each other equally well! You're basically telepathic."
                : "The scoreboard holds the truth of who has the superior memory."}
            </p>
          </div>

          {/* Final Scoreboard grid */}
          <div className="grid grid-cols-2 gap-4 text-center font-black">
            {/* Creator Score Card */}
            <div className="border-4 border-black bg-white p-4 retro-shadow-sm flex flex-col items-center justify-center">
              <Award className="w-8 h-8 text-retroCyan mb-1" />
              <span className="text-[10px] text-gray-500 uppercase">{creatorNickname.toUpperCase()}</span>
              <span className="text-3xl mt-1 text-retroBlue">{quizFinalResults.scores.creator} PTS</span>
              {quizFinalResults.winner === 'creator' && (
                <span className="text-[9px] bg-retroYellow border border-black px-1.5 py-0.5 mt-2 animate-bounce">WINNER ⭐</span>
              )}
            </div>

            {/* Joiner Score Card */}
            <div className="border-4 border-black bg-white p-4 retro-shadow-sm flex flex-col items-center justify-center">
              <Award className="w-8 h-8 text-retroPink mb-1" />
              <span className="text-[10px] text-gray-500 uppercase">{joinerNickname.toUpperCase()}</span>
              <span className="text-3xl mt-1 text-retroPink">{quizFinalResults.scores.joiner} PTS</span>
              {quizFinalResults.winner === 'joiner' && (
                <span className="text-[9px] bg-retroYellow border border-black px-1.5 py-0.5 mt-2 animate-bounce">WINNER ⭐</span>
              )}
            </div>
          </div>

          {/* Compatibility Percentage & Joke */}
          {(() => {
            const totalRounds = quizRoundInfo?.totalRounds || quizSelectedRounds || 5;
            const creatorScore = quizFinalResults.scores.creator || 0;
            const joinerScore = quizFinalResults.scores.joiner || 0;
            const totalScore = creatorScore + joinerScore;
            const maxScore = totalRounds * 2;
            const percentage = Math.min(100, Math.round((totalScore / maxScore) * 100));
            const details = getCompatibilityDetails(percentage);
            const jokeIndex = totalScore % details.jokes.length;
            const joke = details.jokes[jokeIndex];

            return (
              <div className="border-4 border-black p-5 flex flex-col items-center gap-4 bg-retroCyan/5 retro-shadow-sm">
                <span className="text-[10px] bg-black text-white px-2.5 py-1 font-black uppercase tracking-wider">
                  COMPATIBILITY RATIO
                </span>
                <div className="flex flex-col items-center text-center">
                  <span className="text-5xl md:text-6xl font-black text-black tracking-tighter">
                    {percentage}%
                  </span>
                  <span className={`inline-block border-2 border-black font-black text-xs px-3 py-1 mt-2 uppercase ${details.colorClass} rotate-[-1.5deg] retro-shadow-sm`}>
                    {details.rating}
                  </span>
                </div>

                {/* Neubrutalist progress bar */}
                <div className="w-full border-4 border-black h-8 bg-white relative overflow-hidden retro-shadow-sm">
                  <div
                    className="h-full bg-retroGreen border-r-4 border-black transition-all duration-1000 ease-out"
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                {/* Sarcastic/Funny Joke Box */}
                <div className="w-full bg-white border-4 border-black p-4 text-center retro-shadow-sm font-bold mt-2 relative">
                  <span className="absolute -top-3 left-4 bg-retroPink text-black border-2 border-black text-[9px] font-black px-2 py-0.5 uppercase tracking-wide rotate-[-2deg] retro-shadow-sm">
                    AI DIAGNOSIS 🤖
                  </span>
                  <p className="text-xs md:text-sm italic font-black uppercase tracking-tight text-gray-800 pt-2 leading-relaxed">
                    "{joke}"
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Return dashboard trigger */}
          <RetroButton onClick={handleReturnToDashboard} color="bg-retroCyan" className="w-full">
            RETURN TO MENU HUB 🏠
          </RetroButton>
        </div>
      )}

    </div>
  );
};

export default KnowMeQuiz;
