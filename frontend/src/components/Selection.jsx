import React from 'react';
import RetroButton from './RetroButton';
import { CheckSquare, Square, FileImage, Sparkles } from 'lucide-react';

const Selection = ({ roomId, pairedCaptures, selections, socket, isLeader }) => {
  // Toggle photo selection
  const handleToggle = (index) => {
    socket.emit('toggle-selection', { roomId, index });
  };

  // Trigger photostrip generation
  const handleGenerate = () => {
    if (selections.length === 4) {
      socket.emit('request-generate', { roomId });
    }
  };

  // Helper to get selection order display (e.g. 1, 2, 3, 4)
  const getSelectionOrder = (index) => {
    const position = selections.indexOf(index);
    if (position === -1) return null;
    return position + 1;
  };

  // Check if we have 6 captures to choose from
  const totalCaptures = pairedCaptures.filter(c => c && c.creatorImage && c.joinerImage).length;

  return (
    <div className="flex flex-col items-center w-full max-w-4xl mx-auto">
      {/* Cooperative Info Bar */}
      <div className="w-full bg-retroPurple border-4 border-black p-4 mb-6 retro-shadow flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-black uppercase tracking-wider flex items-center gap-2">
            <Sparkles className="w-6 h-6 fill-current text-retroYellow" /> CO-OP SELECTION VIEW
          </h2>
          <p className="text-xs md:text-sm font-mono mt-1 font-bold">
            Work together to select exactly 4 favorite shots to stitch!
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-white border-4 border-black px-4 py-2 font-mono text-center retro-shadow-sm">
            <span className="text-xs block font-black uppercase">SELECTED</span>
            <span className="text-2xl font-black text-retroBlue">{selections.length} / 4</span>
          </div>
        </div>
      </div>

      {/* Grid of captures */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 w-full mb-8">
        {Array.from({ length: 6 }).map((_, index) => {
          const cap = pairedCaptures[index];
          const hasImage = cap && cap.creatorImage && cap.joinerImage;
          const isSelected = selections.includes(index);
          const order = getSelectionOrder(index);

          if (!hasImage) {
            return (
              <div 
                key={index} 
                className="bg-gray-100 border-4 border-black border-dashed aspect-[4/3] flex flex-col items-center justify-center text-gray-400 font-mono p-4 text-center select-none"
              >
                <div className="text-2xl font-black border-4 border-black border-dashed w-12 h-12 flex items-center justify-center mb-2">
                  {index + 1}
                </div>
                <span className="text-xs font-bold uppercase">No Capture Yet</span>
              </div>
            );
          }

          return (
            <div
              key={index}
              onClick={() => handleToggle(index)}
              className={`
                relative bg-white border-4 border-black cursor-pointer overflow-hidden transition-all duration-75 select-none
                ${isSelected ? 'border-retroGreen bg-retroGreen/10 scale-[1.02] retro-shadow-lg' : 'hover:scale-[1.01] retro-shadow'}
              `}
            >
              {/* Badge for Selection Order */}
              {isSelected && (
                <div className="absolute top-2 left-2 z-20 bg-retroGreen text-black border-2 border-black font-black w-8 h-8 flex items-center justify-center font-mono text-sm retro-shadow-sm animate-bounce">
                  #{order}
                </div>
              )}

              {/* Side-by-side capture preview */}
              <div className="flex w-full aspect-[4/3] bg-black scanlines relative">
                {/* Creator (Left) */}
                <div className="w-1/2 h-full border-r-2 border-black overflow-hidden relative">
                  <img
                    src={cap.creatorImage}
                    alt={`Frame ${index + 1} User A`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 left-1 bg-white border border-black text-[9px] font-black px-1 font-mono uppercase">CREATOR</span>
                </div>
                {/* Joiner (Right) */}
                <div className="w-1/2 h-full overflow-hidden relative">
                  <img
                    src={cap.joinerImage}
                    alt={`Frame ${index + 1} User B`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 bg-white border border-black text-[9px] font-black px-1 font-mono uppercase">JOINER</span>
                </div>
              </div>

              {/* Card Footer with Details */}
              <div className="bg-white border-t-4 border-black p-2 flex items-center justify-between font-mono font-bold text-xs">
                <span>SHOT #{index + 1}</span>
                <span className="flex items-center gap-1">
                  {isSelected ? (
                    <span className="text-retroGreen font-black flex items-center gap-1">
                      <CheckSquare className="w-4 h-4 fill-current text-retroGreen text-black" /> SELECTED
                    </span>
                  ) : (
                    <span className="text-gray-500 flex items-center gap-1">
                      <Square className="w-4 h-4" /> CHOOSE
                    </span>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Retro progress indicator */}
      <div className="w-full bg-white border-4 border-black p-3 mb-8 retro-shadow flex items-center justify-between gap-4 font-mono font-bold text-xs md:text-sm">
        <span>STRIP FILL PROGRESS:</span>
        <div className="flex-1 bg-gray-200 border-2 border-black h-6 relative overflow-hidden">
          <div 
            className="bg-retroGreen h-full border-r-2 border-black transition-all duration-300"
            style={{ width: `${(selections.length / 4) * 100}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center font-black">
            {selections.length} / 4 FILLED
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-center w-full">
        <RetroButton
          onClick={handleGenerate}
          color="bg-retroGreen"
          disabled={selections.length !== 4}
          className="w-full sm:w-auto"
        >
          {selections.length === 4 ? (
            <span className="flex items-center justify-center gap-2">
              <FileImage className="w-5 h-5" /> GENERATE Retro Strip!
            </span>
          ) : (
            `Select ${4 - selections.length} more photo${4 - selections.length > 1 ? 's' : ''}`
          )}
        </RetroButton>
      </div>
    </div>
  );
};

export default Selection;
