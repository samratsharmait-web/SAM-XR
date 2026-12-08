
import {
  FormEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  ArrowUp,
  Search,
  Mic,
  ScanLine,
  Sparkles,
  ChevronDown,
  Check,
  Zap,
  BrainCircuit,
  GraduationCap,
  Code2,
  Newspaper,
  Image as ImageIcon,
  ShoppingBag,
  MapPin,
  type LucideIcon,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { modes, searchLink } from "../utils/format";

type ModeDetails = {
  Icon: LucideIcon;
  description: string;
};

function modeDetails(id: string, label: string): ModeDetails {
  const name = `${id} ${label}`.toLowerCase();

  if (name.includes("deep") || name.includes("research")) {
    return {
      Icon: BrainCircuit,
      description: "Explore topics in greater depth",
    };
  }

  if (name.includes("academic")) {
    return {
      Icon: GraduationCap,
      description: "Explore academic knowledge",
    };
  }

  if (name.includes("code")) {
    return {
      Icon: Code2,
      description: "Find programming resources",
    };
  }

  if (name.includes("news")) {
    return {
      Icon: Newspaper,
      description: "Discover news and updates",
    };
  }

  if (name.includes("image")) {
    return {
      Icon: ImageIcon,
      description: "Explore visual content",
    };
  }

  if (name.includes("shopping")) {
    return {
      Icon: ShoppingBag,
      description: "Explore products and stores",
    };
  }

  if (name.includes("place")) {
    return {
      Icon: MapPin,
      description: "Find places and locations",
    };
  }

  if (id === "ai" || name.includes("ai ")) {
    return {
      Icon: Sparkles,
      description: "Explore AI-assisted answers",
    };
  }

  if (name.includes("quick")) {
    return {
      Icon: Zap,
      description: "Fast, focused searching",
    };
  }

  return {
    Icon: Search,
    description: "Discover relevant information",
  };
}

function modeLabel(id: string, label: string) {
  if (id === "ai" && !label.toLowerCase().includes("search")) {
    return `${label} Search`;
  }
  return label;
}

export default function SearchBox({
  initial = "",
  initialMode = "ai",
  focus = "web",
  compact = false,
}: {
  initial?: string;
  initialMode?: string;
  focus?: string;
  compact?: boolean;
}) {
  const [query, setQuery] = useState(initial);
  const [mode, setMode] = useState(initialMode);
  const [isModeOpen, setIsModeOpen] = useState(false);

  const navigate = useNavigate();
  const { notify } = useApp();

  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const activeMode = modes.find(([id]) => id === mode);
  const activeLabel = activeMode
    ? modeLabel(activeMode[0], activeMode[1])
    : "Search Mode";

  const { Icon: ActiveIcon } = activeMode
    ? modeDetails(activeMode[0], activeMode[1])
    : { Icon: Sparkles };

  useEffect(() => {
    setQuery(initial);
    setMode(initialMode);
  }, [initial, initialMode]);

  useEffect(() => {
    function handleShortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (!isModeOpen) return;

    function handlePointerDown(e: PointerEvent) {
      if (
        pickerRef.current &&
        !pickerRef.current.contains(e.target as Node)
      ) {
        setIsModeOpen(false);
      }
    }

    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsModeOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isModeOpen]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const text = query.trim();
    if (!text) return;

    setIsModeOpen(false);
    navigate(searchLink(text, mode, focus));
  }

  function selectMode(id: string) {
    setMode(id);
    setIsModeOpen(false);
    inputRef.current?.focus();
  }

  function handleMenuKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
  ) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;

    e.preventDefault();

    const buttons = Array.from(
      pickerRef.current?.querySelectorAll<HTMLButtonElement>(
        ".samxr-mode-option",
      ) ?? [],
    );

    const index = buttons.indexOf(e.currentTarget);

    if (buttons.length === 0 || index === -1) return;

    const direction = e.key === "ArrowDown" ? 1 : -1;
    buttons[(index + direction + buttons.length) % buttons.length]
      .focus();
  }

  return (
    <form
      onSubmit={submit}
      className={`search-box ${compact ? "compact" : ""}`}
      role="search"
    >
      <div className="search-input-row">
        <Search className="search-leading" size={23} />

        <input
          ref={inputRef}
          value={query}
          maxLength={500}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="What are you curious about?"
          aria-label="Search query"
          required
          autoComplete="off"
        />

        <button
          type="submit"
          className="search-submit"
          aria-label="Search"
          disabled={!query.trim()}
        >
          <ArrowUp size={22} />
        </button>
      </div>

      <div className="search-options">
        <div
          className={`samxr-mode-picker ${
            isModeOpen ? "is-open" : ""
          }`}
          ref={pickerRef}
        >
          <button
            ref={triggerRef}
            type="button"
            className="samxr-mode-trigger"
            aria-label={`Search mode: ${activeLabel}`}
            aria-haspopup="menu"
            aria-expanded={isModeOpen}
            aria-controls={isModeOpen ? menuId : undefined}
            onClick={() => setIsModeOpen((open) => !open)}
          >
            <span className="samxr-mode-trigger-icon">
              <ActiveIcon size={16} />
            </span>

            <span className="samxr-mode-trigger-label">
              {activeLabel}
            </span>

            <ChevronDown
              size={15}
              className={`samxr-mode-chevron ${
                isModeOpen ? "rotated" : ""
              }`}
            />
          </button>

          {isModeOpen && (
            <div
              id={menuId}
              className="samxr-mode-menu"
              role="menu"
              aria-label="Choose search mode"
            >
              <div className="samxr-mode-menu-header">
                <div>
                  <span className="samxr-mode-eyebrow">
                    SAM-XR DISCOVERY
                  </span>

                  <h3>Choose your search</h3>
                  <p>Select how you want to explore.</p>
                </div>

                <span className="samxr-mode-count">
                  {modes.length} modes
                </span>
              </div>

              <div className="samxr-mode-list">
                {modes.map(([id, label]) => {
                  const { Icon, description } = modeDetails(
                    id,
                    label,
                  );
                  const selected = mode === id;

                  return (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      className={`samxr-mode-option ${
                        selected ? "selected" : ""
                      }`}
                      onClick={() => selectMode(id)}
                      onKeyDown={handleMenuKeyDown}
                    >
                      <span className="samxr-option-icon">
                        <Icon size={19} />
                      </span>

                      <span className="samxr-option-content">
                        <span className="samxr-option-title">
                          {modeLabel(id, label)}
                        </span>

                        <span className="samxr-option-description">
                          {description}
                        </span>
                      </span>

                      {selected && (
                        <span className="samxr-option-check">
                          <Check size={16} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="samxr-mode-menu-footer">
                <Sparkles size={14} />
                <span>
                  Discover more with SAM-XR
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="input-tools">
          <button
            type="button"
            className="icon-button"
            aria-label="Image search information"
            title="Image search integration"
            onClick={() =>
              notify(
                "Image upload search is a placeholder. A visual search provider must be connected before images can be submitted.",
              )
            }
          >
            <ScanLine size={19} />
          </button>

          <button
            type="button"
            className="icon-button"
            aria-label="Voice search information"
            title="Voice search placeholder"
            onClick={() =>
              notify(
                "Voice input is a placeholder. Type your search to continue.",
              )
            }
          >
            <Mic size={18} />
          </button>

          <span className="enter-hint">↵ to search</span>
        </div>
      </div>
    </form>
  );
}
