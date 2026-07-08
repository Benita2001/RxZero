const buttonBase =
  "inline-flex items-center justify-center px-6 py-3 font-semibold shadow-lg transition-all duration-200 hover:scale-105 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900 " +
  "disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed";

export const primaryButton = `${buttonBase} bg-[#FFD208] text-[#2D2D2D] hover:bg-[#A38025] focus-visible:ring-[#2D2D2D] cursor-pointer`;
export const secondaryButton = `${buttonBase} bg-black text-[#F4F4F4] hover:bg-[#1F1F1F] focus-visible:ring-[#FFD208] cursor-pointer`;
export const successButton = `${buttonBase} bg-[#A38025] text-[#2D2D2D] hover:bg-[#8F6E1E] focus-visible:ring-[#2D2D2D]`;
export const sectionClass = "bg-[#f4f4f4] shadow-lg p-6 mb-6 text-gray-900";
export const titleClass = "font-bold text-gray-900 text-xl mb-4 border-b-1 border-gray-700 pb-2";
export const inputClass = "w-full py-2 px-3 bg-white border border-gray-300 text-gray-900 font-mono text-sm";
export const labelClass = "block text-gray-800 font-medium mb-1";
