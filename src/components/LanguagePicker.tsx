import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { languageOptions, t } from '../i18n';
import type { Locale } from '../types';

export default function LanguagePicker({ locale, onChange }: { locale: Locale; onChange: (locale: Locale) => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => languageOptions.findIndex((option) => option.locale === locale));
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const optionsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 650px)').matches;

  useEffect(() => {
    if (!open) return;
    const index = Math.max(0, languageOptions.findIndex((option) => option.locale === locale));
    setActive(index);
    requestAnimationFrame(() => optionsRef.current[index]?.focus());
  }, [open, locale]);

  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      const next = (active + 1) % languageOptions.length;
      setActive(next); optionsRef.current[next]?.focus();
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = (active - 1 + languageOptions.length) % languageOptions.length;
      setActive(next); optionsRef.current[next]?.focus();
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : languageOptions.length - 1;
      setActive(next); optionsRef.current[next]?.focus();
    }
    if (mobile && event.key === 'Tab') {
      const focusable = [closeButton.current, ...optionsRef.current.filter(Boolean)] as HTMLButtonElement[];
      const current = focusable.indexOf(document.activeElement as HTMLButtonElement);
      if (event.shiftKey && current <= 0) { event.preventDefault(); focusable.at(-1)?.focus(); }
      else if (!event.shiftKey && current === focusable.length - 1) { event.preventDefault(); focusable[0]?.focus(); }
    }
    if (event.key === 'Enter' || event.key === ' ') {
      const currentOption = languageOptions[active];
      if (currentOption && document.activeElement === optionsRef.current[active]) {
        event.preventDefault(); onChange(currentOption.locale); close();
      }
    }
  };

  const current = languageOptions.find((option) => option.locale === locale) ?? languageOptions[0];
  return <div className="language-picker" onKeyDown={onKeyDown}>
    <button ref={trigger} className="language-trigger" type="button" aria-label={t(locale,'language')} aria-haspopup={mobile?'dialog':'listbox'} aria-expanded={open} title={t(locale,'chooseLanguage')} onClick={() => setOpen((value) => !value)}>
      <img className="language-flag" src={`/flags/${current.country.toUpperCase()}.svg`} alt="" aria-hidden="true" />
      <span className="language-trigger-code">{current.locale === 'zh-CN' ? '中文' : current.locale.toUpperCase()}</span>
      <ChevronDown size={14} className={open?'chevron-open':''}/>
    </button>
    {open&&<div className={mobile?'language-overlay':'language-positioner'} onMouseDown={(event)=>{if(event.target===event.currentTarget)close();}}>
      <div className={mobile?'language-sheet':'language-popover'} role={mobile?'dialog':'listbox'} aria-modal={mobile||undefined} aria-label={t(locale,'language')}>
        {mobile&&<div className="language-sheet-head"><div><span className="eyebrow">{t(locale,'language')}</span><h2>{t(locale,'chooseLanguage')}</h2></div><button ref={closeButton} className="language-sheet-close" type="button" aria-label={t(locale,'close')} onClick={close}><X size={20}/></button></div>}
        {!mobile&&<div className="language-popover-title">{t(locale,'language')}</div>}
        {languageOptions.map((option,index)=><button ref={(node)=>{optionsRef.current[index]=node;}} className={`language-option ${option.locale===locale?'selected':''}`} role="option" aria-selected={option.locale===locale} type="button" key={option.locale} onMouseEnter={()=>setActive(index)} onClick={()=>{onChange(option.locale);close();}}>
          <img className="language-flag" src={`/flags/${option.country.toUpperCase()}.svg`} alt="" aria-hidden="true" />
          <span className="language-option-label"><b>{t(locale,option.labelKey)}</b><small>{option.nativeName}</small></span>
          {option.locale===locale&&<Check size={17} className="language-check" aria-label={t(locale,'current')}/>}
        </button>)}
      </div>
    </div>}
  </div>;
}
