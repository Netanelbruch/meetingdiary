import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E0D5] bg-[#FBF3EE] p-5">
          <div className="min-w-0">
            <div className="text-base font-bold text-[#231B16]">
              התקנה כאפליקציה על מסך הבית בטלפון
            </div>
            <p className="mt-0.5 text-sm text-[#594E46]">
              פותח את היומן במסך מלא עם אייקון ייעודי, ועובד בצורה מהירה גם בלי אינטרנט.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#B85D3B] px-5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#9D4A2B]"
          >
            {isInstallable ? <Download className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
            <span>{isInstallable ? 'התקנה עכשיו' : 'הוראות התקנה לטלפון'}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E8E0D5] bg-white px-3 text-xs font-medium text-[#231B16] whitespace-nowrap transition-colors hover:border-[#B85D3B] hover:text-[#9D4A2B]"
        >
          {isInstallable ? <Download className="h-3.5 w-3.5 text-[#B85D3B]" /> : <Smartphone className="h-3.5 w-3.5 text-[#B85D3B]" />}
          <span>התקנה בטלפון</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#231B16]/40 p-4 backdrop-blur-[1px]"
          onClick={() => setShowGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="התקנה למסך הבית"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[#E8E0D5] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-xl font-bold text-[#231B16]">הוספה למסך הבית בטלפון</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="סגירה"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#75675C] hover:bg-[#FAF7F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#231B16]">
                <li>1. פתחי את הקישור של האפליקציה בדפדפן <strong>Safari</strong> באייפון.</li>
                <li>2. לחצי על כפתור ה<strong>שיתוף</strong> (הריבוע עם החץ למעלה בתחתית המסך).</li>
                <li>3. גללי מעט למטה ובחרי <strong>הוספה למסך הבית</strong> (Add to Home Screen).</li>
                <li>4. לחצי <strong>הוסף</strong> — האייקון של יומן המספרה יופיע על המסך הראשי.</li>
              </ol>
            ) : (
              <div className="mt-4 space-y-4 text-sm leading-relaxed text-[#231B16]">
                <div>
                  <div className="font-semibold text-[#9D4A2B]">באנדרואיד (Chrome):</div>
                  <p className="mt-1 text-[#594E46]">
                    לחצי על שלוש הנקודות בפינה העליונה של הדפדפן ובחרי <strong>התקנת אפליקציה</strong> או <strong>הוספה למסך הבית</strong>.
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-[#9D4A2B]">באייפון (Safari):</div>
                  <p className="mt-1 text-[#594E46]">
                    לחצי על כפתור ה<strong>שיתוף</strong> בתחתית המסך ובחרי <strong>הוספה למסך הבית</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 h-11 w-full rounded-lg bg-[#B85D3B] text-sm font-medium text-white transition-colors hover:bg-[#9D4A2B]"
            >
              הבנתי, סגירה
            </button>
          </div>
        </div>
      )}
    </>
  );
};
