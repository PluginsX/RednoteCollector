const PANEL_CSS = `
.rednote-floating-panel {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  opacity: 0;
  transform: scale(0.96);
  transition: opacity 0.2s ease, transform 0.2s ease;
  box-sizing: border-box;
  pointer-events: auto;
}

.rednote-floating-panel.visible {
  opacity: 1;
  transform: scale(1);
}

.rednote-floating-panel.window-mode {
  width: 80%;
  height: 80%;
  max-width: 800px;
  max-height: 600px;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.22);
  overflow: visible;
}

.rednote-floating-panel.fullscreen-mode {
  width: 100vw !important;
  height: 100vh !important;
  max-width: none !important;
  max-height: none !important;
  left: 0 !important;
  top: 0 !important;
  transform: none !important;
  border-radius: 0;
}

.rednote-floating-panel-wrapper {
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  background: #fff;
}

.rednote-floating-panel.fullscreen-mode .rednote-floating-panel-wrapper {
  border-radius: 0;
}

.rednote-floating-panel-header {
  height: 48px;
  padding: 0 12px;
  background: linear-gradient(135deg, #ff2442, #ff6b6b);
  color: #fff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
  cursor: grab;
  user-select: none;
  border-radius: 12px 12px 0 0;
}

.rednote-floating-panel.fullscreen-mode .rednote-floating-panel-header {
  border-radius: 0;
}

.rednote-floating-panel-header:active,
.rednote-floating-panel.dragging .rednote-floating-panel-header {
  cursor: grabbing;
}

.rednote-floating-panel-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.rednote-floating-panel-logo {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  flex-shrink: 0;
  pointer-events: none;
}

.rednote-floating-panel-title {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
}

.rednote-floating-panel-buttons {
  display: flex;
  gap: 8px;
  align-items: center;
}

.rednote-floating-panel-button {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.22);
  border: none;
  color: #fff;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s, transform 0.15s;
}

.rednote-floating-panel-button:hover {
  background: rgba(255, 255, 255, 0.35);
  transform: scale(1.08);
}

.rednote-floating-panel-button:active {
  transform: scale(0.95);
}

.rednote-floating-panel-content {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  position: relative;
}

.rednote-floating-panel-iframe {
  width: 100%;
  height: 100%;
  border: none;
  background: #fafafa;
}

.rednote-floating-panel-resize-handles {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}

.rednote-floating-panel-wrapper {
  position: relative;
  z-index: 1;
}

.rednote-resize-handle {
  position: absolute;
  background: rgba(255, 36, 66, 0.28);
  opacity: 0;
  transition: opacity 0.2s ease, background 0.2s ease;
  pointer-events: auto;
}

.rednote-floating-panel:hover .rednote-resize-handle {
  opacity: 0.35;
}

.rednote-resize-handle:hover {
  opacity: 0.65 !important;
  background: rgba(255, 36, 66, 0.5);
}

.rednote-resize-handle.resizing {
  opacity: 0.8 !important;
  background: rgba(255, 36, 66, 0.65);
}

.rednote-resize-handle.corner {
  width: calc(var(--border-radius, 12px) + var(--handle-width, 10px));
  height: calc(var(--border-radius, 12px) + var(--handle-width, 10px));
}

.rednote-resize-handle.corner.top-left {
  top: calc(var(--handle-width, 10px) * -1);
  left: calc(var(--handle-width, 10px) * -1);
  cursor: nwse-resize;
  border-radius: 100% 0 0 0;
}

.rednote-resize-handle.corner.top-right {
  top: calc(var(--handle-width, 10px) * -1);
  right: calc(var(--handle-width, 10px) * -1);
  cursor: nesw-resize;
  border-radius: 0 100% 0 0;
}

.rednote-resize-handle.corner.bottom-left {
  bottom: calc(var(--handle-width, 10px) * -1);
  left: calc(var(--handle-width, 10px) * -1);
  cursor: nesw-resize;
  border-radius: 0 0 0 100%;
}

.rednote-resize-handle.corner.bottom-right {
  bottom: calc(var(--handle-width, 10px) * -1);
  right: calc(var(--handle-width, 10px) * -1);
  cursor: nwse-resize;
  border-radius: 0 0 100% 0;
}

.rednote-resize-handle.edge {
  background: rgba(255, 36, 66, 0.18);
}

.rednote-resize-handle.edge.top {
  top: calc(var(--handle-width, 10px) * -1);
  left: var(--border-radius, 12px);
  right: var(--border-radius, 12px);
  height: var(--handle-width, 10px);
  cursor: ns-resize;
}

.rednote-resize-handle.edge.bottom {
  bottom: calc(var(--handle-width, 10px) * -1);
  left: var(--border-radius, 12px);
  right: var(--border-radius, 12px);
  height: var(--handle-width, 10px);
  cursor: ns-resize;
}

.rednote-resize-handle.edge.left {
  left: calc(var(--handle-width, 10px) * -1);
  top: var(--border-radius, 12px);
  bottom: var(--border-radius, 12px);
  width: var(--handle-width, 10px);
  cursor: ew-resize;
}

.rednote-resize-handle.edge.right {
  right: calc(var(--handle-width, 10px) * -1);
  top: var(--border-radius, 12px);
  bottom: var(--border-radius, 12px);
  width: var(--handle-width, 10px);
  cursor: ew-resize;
}
`;

const STORAGE_KEY_MODE = 'rednote-panel-mode';
const STORAGE_KEY_SIZE = 'rednote-panel-size';

export interface FloatingPanelOptions {
  id: string;
  title: string;
  iframeSrc: string;
  onClose?: () => void;
}

function injectPanelStyles(): void {
  if (document.getElementById('rednote-floating-panel-styles')) return;
  const style = document.createElement('style');
  style.id = 'rednote-floating-panel-styles';
  style.textContent = PANEL_CSS;
  document.head.appendChild(style);
}

export class FloatingPanel {
  element: HTMLElement;
  private wrapper: HTMLElement;
  private header: HTMLElement;
  private contentContainer: HTMLElement;
  private iframe: HTMLIFrameElement;
  private resizeHandlesContainer: HTMLElement | null = null;
  private modeToggleBtn: HTMLButtonElement;
  private collapseBtn: HTMLButtonElement;

  private useWindowMode = true;
  private collapsed = false;
  private preCollapseRect: { width: number; height: number; left: number; top: number } | null = null;

  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private initialLeft = 0;
  private initialTop = 0;
  private totalDragDistance = 0;

  private readonly borderRadius = 12;
  private readonly handleWidth = 10;
  private readonly minWidth = 320;
  private readonly minHeight = 240;

  constructor(private options: FloatingPanelOptions) {
    injectPanelStyles();
    this.loadPreference();
    this.createElement();
    this.enableDrag();
    if (this.useWindowMode) {
      this.createResizeHandles();
      this.enableResize();
    }
    this.bindWindowResize();
  }

  private createElement(): void {
    this.element = document.createElement('div');
    this.element.id = this.options.id;
    this.element.className = `rednote-floating-panel ${this.useWindowMode ? 'window-mode' : 'fullscreen-mode'}`;

    this.wrapper = document.createElement('div');
    this.wrapper.className = 'rednote-floating-panel-wrapper';

    this.header = document.createElement('div');
    this.header.className = 'rednote-floating-panel-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'rednote-floating-panel-title-wrap';

    const logo = document.createElement('img');
    logo.className = 'rednote-floating-panel-logo';
    logo.src = chrome.runtime.getURL('src/image/ico.svg');
    logo.alt = '';
    titleWrap.appendChild(logo);

    const title = document.createElement('h2');
    title.className = 'rednote-floating-panel-title';
    title.textContent = this.options.title;
    titleWrap.appendChild(title);

    this.header.appendChild(titleWrap);

    const buttons = document.createElement('div');
    buttons.className = 'rednote-floating-panel-buttons';

    this.modeToggleBtn = document.createElement('button');
    this.modeToggleBtn.className = 'rednote-floating-panel-button mode-toggle-button';
    this.modeToggleBtn.title = this.useWindowMode ? '切换到全屏模式' : '切换到窗口模式';
    this.modeToggleBtn.textContent = this.useWindowMode ? '⛶' : '◱';
    this.modeToggleBtn.addEventListener('click', () => this.toggleWindowMode());
    buttons.appendChild(this.modeToggleBtn);

    this.collapseBtn = document.createElement('button');
    this.collapseBtn.className = 'rednote-floating-panel-button collapse-button';
    this.collapseBtn.title = '折叠';
    this.collapseBtn.textContent = '−';
    this.collapseBtn.addEventListener('click', () => this.toggleCollapse());
    buttons.appendChild(this.collapseBtn);

    if (this.options.onClose) {
      const closeBtn = document.createElement('button');
      closeBtn.className = 'rednote-floating-panel-button close-button';
      closeBtn.title = '关闭';
      closeBtn.textContent = '✕';
      closeBtn.addEventListener('click', () => this.options.onClose?.());
      buttons.appendChild(closeBtn);
    }

    this.header.appendChild(buttons);

    this.header.addEventListener('dblclick', (e) => {
      if ((e.target as HTMLElement).closest('.rednote-floating-panel-button')) return;
      this.toggleWindowMode();
    });

    this.contentContainer = document.createElement('div');
    this.contentContainer.className = 'rednote-floating-panel-content';

    this.iframe = document.createElement('iframe');
    this.iframe.src = this.options.iframeSrc;
    this.iframe.className = 'rednote-floating-panel-iframe';
    this.iframe.allow = 'clipboard-write';
    this.contentContainer.appendChild(this.iframe);

    this.wrapper.appendChild(this.header);
    this.wrapper.appendChild(this.contentContainer);
    this.element.appendChild(this.wrapper);

    document.body.appendChild(this.element);

    this.applyInitialGeometry();

    requestAnimationFrame(() => {
      this.element.classList.add('visible');
    });
  }

  private applyInitialGeometry(): void {
    if (this.useWindowMode) {
      const saved = this.loadWindowSize();
      if (saved) {
        this.element.style.width = `${saved.width}px`;
        this.element.style.height = `${saved.height}px`;
        this.element.style.left = `${saved.left}px`;
        this.element.style.top = `${saved.top}px`;
        this.element.style.transform = 'none';
      } else {
        this.element.style.width = '80%';
        this.element.style.height = '80%';
        this.element.style.maxWidth = '800px';
        this.element.style.maxHeight = '600px';
        this.element.style.left = '50%';
        this.element.style.top = '50%';
        this.element.style.transform = 'translate(-50%, -50%)';
      }
      this.element.style.position = 'fixed';
    } else {
      this.element.style.width = '100vw';
      this.element.style.height = '100vh';
      this.element.style.left = '0';
      this.element.style.top = '0';
      this.element.style.transform = 'none';
      this.element.style.maxWidth = 'none';
      this.element.style.maxHeight = 'none';
    }
  }

  private createResizeHandles(): void {
    if (this.resizeHandlesContainer) return;

    this.resizeHandlesContainer = document.createElement('div');
    this.resizeHandlesContainer.className = 'rednote-floating-panel-resize-handles';
    this.resizeHandlesContainer.style.setProperty('--handle-width', `${this.handleWidth}px`);
    this.resizeHandlesContainer.style.setProperty('--border-radius', `${this.borderRadius}px`);

    const handles = [
      { name: 'top-left', className: 'corner top-left' },
      { name: 'top', className: 'edge top' },
      { name: 'top-right', className: 'corner top-right' },
      { name: 'left', className: 'edge left' },
      { name: 'right', className: 'edge right' },
      { name: 'bottom-left', className: 'corner bottom-left' },
      { name: 'bottom', className: 'edge bottom' },
      { name: 'bottom-right', className: 'corner bottom-right' },
    ];

    for (const handle of handles) {
      const el = document.createElement('div');
      el.className = `rednote-resize-handle ${handle.className}`;
      el.setAttribute('data-handle', handle.name);
      this.resizeHandlesContainer.appendChild(el);
    }

    this.element.insertBefore(this.resizeHandlesContainer, this.element.firstChild);
  }

  private enableDrag(): void {
    const header = this.header;

    header.addEventListener('pointerdown', (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('.rednote-floating-panel-button')) return;
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;

      e.preventDefault();
      header.setPointerCapture(e.pointerId);

      this.dragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.totalDragDistance = 0;

      const rect = this.element.getBoundingClientRect();
      this.initialLeft = rect.left;
      this.initialTop = rect.top;

      this.element.style.transition = 'none';
      this.element.classList.add('dragging');
    });

    header.addEventListener('pointermove', (e: PointerEvent) => {
      if (!this.dragging) return;
      e.preventDefault();

      const deltaX = e.clientX - this.dragStartX;
      const deltaY = e.clientY - this.dragStartY;
      this.totalDragDistance += Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      const newLeft = this.initialLeft + deltaX;
      const newTop = this.initialTop + deltaY;
      const maxX = window.innerWidth - this.element.offsetWidth;
      const maxY = window.innerHeight - this.element.offsetHeight;

      this.element.style.left = `${Math.max(0, Math.min(newLeft, maxX))}px`;
      this.element.style.top = `${Math.max(0, Math.min(newTop, maxY))}px`;
      this.element.style.transform = 'none';
    });

    header.addEventListener('pointerup', (e: PointerEvent) => {
      if (!this.dragging) return;
      header.releasePointerCapture(e.pointerId);
      this.dragging = false;
      this.element.classList.remove('dragging');

      if (this.useWindowMode) {
        this.saveWindowSize();
      }

      if (this.totalDragDistance > 5) {
        header.style.pointerEvents = 'none';
        setTimeout(() => {
          header.style.pointerEvents = 'auto';
        }, 100);
      }
    });

    header.addEventListener('pointercancel', () => {
      this.dragging = false;
      this.element.classList.remove('dragging');
    });
  }

  private enableResize(): void {
    if (!this.resizeHandlesContainer) return;
    const handles = this.resizeHandlesContainer.querySelectorAll('.rednote-resize-handle');

    handles.forEach((handle) => {
      handle.addEventListener('pointerdown', (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();

        const handleType = (handle as HTMLElement).getAttribute('data-handle')!;
        const rect = this.element.getBoundingClientRect();
        const startX = e.clientX;
        const startY = e.clientY;
        const startWidth = rect.width;
        const startHeight = rect.height;
        const startLeft = rect.left;
        const startTop = rect.top;

        (handle as HTMLElement).setPointerCapture(e.pointerId);
        (handle as HTMLElement).classList.add('resizing');
        this.element.style.transition = 'none';

        const onMove = (moveEvent: PointerEvent) => {
          const deltaX = moveEvent.clientX - startX;
          const deltaY = moveEvent.clientY - startY;

          let newWidth = startWidth;
          let newHeight = startHeight;
          let newLeft = startLeft;
          let newTop = startTop;

          switch (handleType) {
            case 'top-left':
              newWidth = Math.max(this.minWidth, startWidth - deltaX);
              newHeight = Math.max(this.minHeight, startHeight - deltaY);
              newLeft = startLeft + (startWidth - newWidth);
              newTop = startTop + (startHeight - newHeight);
              break;
            case 'top':
              newHeight = Math.max(this.minHeight, startHeight - deltaY);
              newTop = startTop + (startHeight - newHeight);
              break;
            case 'top-right':
              newWidth = Math.max(this.minWidth, startWidth + deltaX);
              newHeight = Math.max(this.minHeight, startHeight - deltaY);
              newTop = startTop + (startHeight - newHeight);
              break;
            case 'left':
              newWidth = Math.max(this.minWidth, startWidth - deltaX);
              newLeft = startLeft + (startWidth - newWidth);
              break;
            case 'right':
              newWidth = Math.max(this.minWidth, startWidth + deltaX);
              break;
            case 'bottom-left':
              newWidth = Math.max(this.minWidth, startWidth - deltaX);
              newHeight = Math.max(this.minHeight, startHeight + deltaY);
              newLeft = startLeft + (startWidth - newWidth);
              break;
            case 'bottom':
              newHeight = Math.max(this.minHeight, startHeight + deltaY);
              break;
            case 'bottom-right':
              newWidth = Math.max(this.minWidth, startWidth + deltaX);
              newHeight = Math.max(this.minHeight, startHeight + deltaY);
              break;
          }

          const maxW = window.innerWidth;
          const maxH = window.innerHeight;
          newWidth = Math.min(newWidth, maxW);
          newHeight = Math.min(newHeight, maxH);

          const maxX = window.innerWidth - newWidth;
          const maxY = window.innerHeight - newHeight;
          newLeft = Math.max(0, Math.min(newLeft, maxX));
          newTop = Math.max(0, Math.min(newTop, maxY));

          this.element.style.width = `${newWidth}px`;
          this.element.style.height = `${newHeight}px`;
          this.element.style.left = `${newLeft}px`;
          this.element.style.top = `${newTop}px`;
          this.element.style.transform = 'none';
          this.element.style.maxWidth = 'none';
          this.element.style.maxHeight = 'none';
        };

        const onUp = () => {
          (handle as HTMLElement).releasePointerCapture(e.pointerId);
          (handle as HTMLElement).classList.remove('resizing');

          const currentRect = this.element.getBoundingClientRect();
          const isMaximized = currentRect.width >= window.innerWidth - 1 && currentRect.height >= window.innerHeight - 1;

          if (isMaximized) {
            this.clearWindowSize();
            this.toggleWindowMode();
          } else {
            this.saveWindowSize();
          }

          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', onUp);
          document.removeEventListener('pointercancel', onUp);
        };

        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onUp);
      });
    });
  }

  private bindWindowResize(): void {
    let resizeTimeout: ReturnType<typeof setTimeout>;
    window.addEventListener('resize', () => {
      if (!this.useWindowMode) return;
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => this.adjustToViewport(), 100);
    });
  }

  private adjustToViewport(): void {
    if (!this.element || !this.useWindowMode) return;

    const rect = this.element.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    let newLeft = rect.left;
    let newTop = rect.top;
    let newWidth = rect.width;
    let newHeight = rect.height;
    let needs = false;

    if (rect.right > viewportW) {
      if (rect.width > viewportW) {
        newWidth = Math.max(this.minWidth, viewportW);
        newLeft = 0;
      } else {
        newLeft = Math.max(0, viewportW - rect.width);
      }
      needs = true;
    } else if (rect.left < 0) {
      newLeft = 0;
      needs = true;
    }

    if (rect.bottom > viewportH) {
      if (rect.height > viewportH) {
        newHeight = Math.max(this.minHeight, viewportH);
        newTop = 0;
      } else {
        newTop = Math.max(0, viewportH - rect.height);
      }
      needs = true;
    } else if (rect.top < 0) {
      newTop = 0;
      needs = true;
    }

    if (needs) {
      this.element.style.left = `${newLeft}px`;
      this.element.style.top = `${newTop}px`;
      if (newWidth !== rect.width) this.element.style.width = `${newWidth}px`;
      if (newHeight !== rect.height) this.element.style.height = `${newHeight}px`;
      this.saveWindowSize();
    }
  }

  private toggleWindowMode(): void {
    // Cannot toggle mode while collapsed; expand first.
    if (this.collapsed) {
      this.toggleCollapse();
      return;
    }

    this.useWindowMode = !this.useWindowMode;
    this.savePreference();

    this.element.classList.remove('window-mode', 'fullscreen-mode');
    this.element.classList.add(this.useWindowMode ? 'window-mode' : 'fullscreen-mode');

    if (this.useWindowMode) {
      this.applyInitialGeometry();
      if (!this.resizeHandlesContainer) {
        this.createResizeHandles();
        this.enableResize();
      } else {
        this.resizeHandlesContainer.style.display = 'block';
      }
      this.modeToggleBtn.textContent = '⛶';
      this.modeToggleBtn.title = '切换到全屏模式';
    } else {
      this.element.style.width = '100vw';
      this.element.style.height = '100vh';
      this.element.style.left = '0';
      this.element.style.top = '0';
      this.element.style.transform = 'none';
      this.element.style.maxWidth = 'none';
      this.element.style.maxHeight = 'none';
      if (this.resizeHandlesContainer) {
        this.resizeHandlesContainer.style.display = 'none';
      }
      this.modeToggleBtn.textContent = '◱';
      this.modeToggleBtn.title = '切换到窗口模式';
    }
  }

  private toggleCollapse(): void {
    if (!this.useWindowMode) return;

    this.collapsed = !this.collapsed;
    this.postMessageToIframe({ type: 'PANEL_COLLAPSE', collapsed: this.collapsed });

    if (this.collapsed) {
      const rect = this.element.getBoundingClientRect();
      this.preCollapseRect = { width: rect.width, height: rect.height, left: rect.left, top: rect.top };
      this.element.style.width = '48px';
      this.element.style.height = '48px';
      this.element.style.minWidth = '48px';
      this.element.style.minHeight = '48px';
      this.collapseBtn.textContent = '+';
      this.collapseBtn.title = '展开';
    } else {
      const saved = this.preCollapseRect ?? this.loadWindowSize();
      if (saved) {
        this.element.style.width = `${saved.width}px`;
        this.element.style.height = `${saved.height}px`;
        this.element.style.left = `${saved.left}px`;
        this.element.style.top = `${saved.top}px`;
        this.element.style.transform = 'none';
      } else {
        this.element.style.width = '80%';
        this.element.style.height = '80%';
        this.element.style.left = '50%';
        this.element.style.top = '50%';
        this.element.style.transform = 'translate(-50%, -50%)';
      }
      this.element.style.minWidth = '';
      this.element.style.minHeight = '';
      this.collapseBtn.textContent = '−';
      this.collapseBtn.title = '折叠';
    }
  }

  private postMessageToIframe(data: unknown): void {
    try {
      this.iframe.contentWindow?.postMessage(data, '*');
    } catch {
      /* ignore */
    }
  }

  private savePreference(): void {
    try {
      localStorage.setItem(STORAGE_KEY_MODE, JSON.stringify({ useWindowMode: this.useWindowMode, timestamp: Date.now() }));
    } catch {
      /* ignore */
    }
  }

  private loadPreference(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_MODE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.useWindowMode === 'boolean') {
          this.useWindowMode = parsed.useWindowMode;
        }
      }
    } catch {
      /* ignore */
    }
  }

  private saveWindowSize(): void {
    if (!this.element || !this.useWindowMode) return;
    const rect = this.element.getBoundingClientRect();
    try {
      localStorage.setItem(STORAGE_KEY_SIZE, JSON.stringify({
        width: rect.width,
        height: rect.height,
        left: rect.left,
        top: rect.top,
        timestamp: Date.now(),
      }));
    } catch {
      /* ignore */
    }
  }

  private loadWindowSize(): { width: number; height: number; left: number; top: number } | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SIZE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.width && parsed.height) {
          return parsed;
        }
      }
    } catch {
      /* ignore */
    }
    return null;
  }

  private clearWindowSize(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_SIZE);
    } catch {
      /* ignore */
    }
  }

  destroy(): void {
    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
