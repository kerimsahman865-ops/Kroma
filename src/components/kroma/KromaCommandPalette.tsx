import React, { useState, useEffect, useRef } from 'react';
import { Search } from 'lucide-react';

export interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Format' | 'LUTs' | 'Edit' | 'Text' | 'Animate' | 'Export' | 'View';
  icon: React.ReactNode;
  action: () => void;
}

interface KromaCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  commands: CommandItem[];
}

export const KromaCommandPalette: React.FC<KromaCommandPaletteProps> = ({
  isOpen,
  onClose,
  commands,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const filtered = commands.filter(
    (c) =>
      c.title.toLowerCase().includes(query.toLowerCase()) ||
      c.subtitle.toLowerCase().includes(query.toLowerCase()) ||
      c.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % Math.max(1, filtered.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          filtered[selectedIndex].action();
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filtered, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/70 flex items-start justify-center pt-24 p-4 z-[80] select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#232323] border border-[#424242] rounded-[3px] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-3 py-2 bg-[#1C1C1C] border-b border-[#353535] flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-[#8E8E8E] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search commands, formats, animations, or filters..."
            className="w-full bg-transparent text-[12px] text-[#EBEBEB] placeholder-[#7E7E7E] outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded-[2px] bg-[#2C2C2C] border border-[#3E3E3E] text-[9.5px] font-mono text-[#A8A8A8]">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-1 space-y-[1px]">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-[11.5px] text-[#8E8E8E]">
              No results found for "{query}"
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full px-2.5 py-1.5 rounded-[2px] flex items-center justify-between text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#1473E6] text-white' : 'text-[#D4D4D4] hover:bg-[#2E2E2E]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={isSelected ? 'text-white shrink-0' : 'text-[#9E9E9E] shrink-0'}>
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium truncate">{item.title}</p>
                      <p className={`text-[10.5px] truncate ${isSelected ? 'text-white/80' : 'text-[#8E8E8E]'}`}>
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-mono shrink-0 ml-2 ${isSelected ? 'text-white/80' : 'text-[#7E7E7E]'}`}>
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
