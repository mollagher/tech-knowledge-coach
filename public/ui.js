const { useEffect, useMemo, useRef, useState } = React;
const { createPortal } = ReactDOM;

const DROPDOWN_OFFSET = 8;
const DROPDOWN_PADDING = 12;
const DROPDOWN_MAX_HEIGHT = 280;
const DROPDOWN_MIN_HEIGHT = 120;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function CustomSelect({ id, label, value, options, onChange, disabled = false, fullWidth = false }) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState(null);

  const listboxId = `${id}-listbox`;
  const selectedIndex = useMemo(
    () => options.findIndex((option) => option.value === value),
    [options, value]
  );
  const currentOption = options[selectedIndex] ?? options[0] ?? null;

  function updateMenuPosition() {
    if (!triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const width = Math.min(rect.width, viewportWidth - (DROPDOWN_PADDING * 2));
    const left = clamp(rect.left, DROPDOWN_PADDING, viewportWidth - width - DROPDOWN_PADDING);
    const belowSpace = viewportHeight - rect.bottom - DROPDOWN_OFFSET - DROPDOWN_PADDING;
    const aboveSpace = rect.top - DROPDOWN_OFFSET - DROPDOWN_PADDING;
    const measuredHeight = menuRef.current ? menuRef.current.offsetHeight : DROPDOWN_MAX_HEIGHT;
    const shouldOpenAbove = belowSpace < DROPDOWN_MIN_HEIGHT && aboveSpace > belowSpace;
    const availableHeight = Math.max(
      shouldOpenAbove ? aboveSpace : belowSpace,
      DROPDOWN_MIN_HEIGHT
    );
    const height = Math.min(measuredHeight, DROPDOWN_MAX_HEIGHT, availableHeight);
    const top = shouldOpenAbove
      ? Math.max(DROPDOWN_PADDING, rect.top - DROPDOWN_OFFSET - height)
      : Math.min(
        viewportHeight - DROPDOWN_PADDING - height,
        rect.bottom + DROPDOWN_OFFSET
      );

    setMenuStyle({
      left,
      top,
      width,
      maxHeight: Math.min(DROPDOWN_MAX_HEIGHT, availableHeight),
      transformOrigin: shouldOpenAbove ? 'bottom center' : 'top center'
    });
  }

  function closeMenu({ restoreFocus = false } = {}) {
    setIsOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }

  function openMenu(nextIndex = selectedIndex >= 0 ? selectedIndex : 0) {
    setActiveIndex(nextIndex);
    setIsOpen(true);
  }

  function selectOption(optionValue) {
    onChange(optionValue);
    closeMenu({ restoreFocus: true });
  }

  useEffect(() => {
    if (!isOpen) return undefined;

    updateMenuPosition();

    function handlePointerDown(event) {
      const target = event.target;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      closeMenu();
    }

    function handleViewportChange() {
      updateMenuPosition();
    }

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [isOpen, selectedIndex]);

  useEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
  }, [isOpen, activeIndex, options.length]);

  useEffect(() => {
    if (!isOpen) return;
    const activeOptionNode = document.getElementById(`${listboxId}-option-${activeIndex}`);
    activeOptionNode?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen, listboxId]);

  function handleTriggerKeyDown(event) {
    if (disabled || options.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        openMenu(selectedIndex >= 0 ? selectedIndex : 0);
        return;
      }
      setActiveIndex((currentIndex) => Math.min(currentIndex + 1, options.length - 1));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        openMenu(selectedIndex >= 0 ? selectedIndex : options.length - 1);
        return;
      }
      setActiveIndex((currentIndex) => Math.max(currentIndex - 1, 0));
      return;
    }

    if (event.key === 'Home' && isOpen) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }

    if (event.key === 'End' && isOpen) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!isOpen) {
        openMenu(selectedIndex >= 0 ? selectedIndex : 0);
        return;
      }
      const activeOption = options[activeIndex];
      if (activeOption) {
        selectOption(activeOption.value);
      }
      return;
    }

    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      closeMenu({ restoreFocus: true });
    }
  }

  return (
    <div className={`custom-select${fullWidth ? ' full-width' : ''}${isOpen ? ' open' : ''}`}>
      <label htmlFor={id} className="custom-select-label">{label}</label>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="custom-select-trigger"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-disabled={disabled}
        disabled={disabled}
        onClick={() => {
          if (isOpen) {
            closeMenu({ restoreFocus: true });
            return;
          }
          openMenu();
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="custom-select-value">{currentOption?.label ?? 'Select an option'}</span>
        <span className="custom-select-caret" aria-hidden="true">▾</span>
      </button>
      {isOpen && menuStyle && createPortal(
        <div
          ref={menuRef}
          id={listboxId}
          className="custom-select-menu"
          role="listbox"
          aria-label={label}
          style={menuStyle}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;

            return (
              <button
                key={option.value}
                id={`${listboxId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`custom-select-option${isSelected ? ' selected' : ''}${isActive ? ' active' : ''}`}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(option.value)}
              >
                <span>{option.label}</span>
                {isSelected && <span className="custom-select-check" aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
}

window.TechKnowledgeCoachUI = {
  CustomSelect
};
