"use strict";
(() => {
  // src/content/floating-panel.ts
  var PANEL_CSS = `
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
  background: none;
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
  var STORAGE_KEY_MODE = "rednote-panel-mode";
  var STORAGE_KEY_SIZE = "rednote-panel-size";
  function injectPanelStyles() {
    if (document.getElementById("rednote-floating-panel-styles")) return;
    const style = document.createElement("style");
    style.id = "rednote-floating-panel-styles";
    style.textContent = PANEL_CSS;
    document.head.appendChild(style);
  }
  var FloatingPanel = class {
    constructor(options) {
      this.options = options;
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
    element;
    wrapper;
    header;
    contentContainer;
    iframe;
    resizeHandlesContainer = null;
    modeToggleBtn;
    collapseBtn;
    useWindowMode = true;
    collapsed = false;
    preCollapseRect = null;
    dragging = false;
    dragStartX = 0;
    dragStartY = 0;
    initialLeft = 0;
    initialTop = 0;
    totalDragDistance = 0;
    borderRadius = 12;
    handleWidth = 10;
    minWidth = 320;
    minHeight = 240;
    createElement() {
      this.element = document.createElement("div");
      this.element.id = this.options.id;
      this.element.className = `rednote-floating-panel ${this.useWindowMode ? "window-mode" : "fullscreen-mode"}`;
      this.wrapper = document.createElement("div");
      this.wrapper.className = "rednote-floating-panel-wrapper";
      this.header = document.createElement("div");
      this.header.className = "rednote-floating-panel-header";
      const titleWrap = document.createElement("div");
      titleWrap.className = "rednote-floating-panel-title-wrap";
      const logo = document.createElement("img");
      logo.className = "rednote-floating-panel-logo";
      logo.src = chrome.runtime.getURL("src/image/ico.svg");
      logo.alt = "";
      titleWrap.appendChild(logo);
      const title = document.createElement("h2");
      title.className = "rednote-floating-panel-title";
      title.textContent = this.options.title;
      titleWrap.appendChild(title);
      this.header.appendChild(titleWrap);
      const buttons = document.createElement("div");
      buttons.className = "rednote-floating-panel-buttons";
      this.modeToggleBtn = document.createElement("button");
      this.modeToggleBtn.className = "rednote-floating-panel-button mode-toggle-button";
      this.modeToggleBtn.title = this.useWindowMode ? "\u5207\u6362\u5230\u5168\u5C4F\u6A21\u5F0F" : "\u5207\u6362\u5230\u7A97\u53E3\u6A21\u5F0F";
      this.modeToggleBtn.textContent = this.useWindowMode ? "\u26F6" : "\u25F1";
      this.modeToggleBtn.addEventListener("click", () => this.toggleWindowMode());
      buttons.appendChild(this.modeToggleBtn);
      this.collapseBtn = document.createElement("button");
      this.collapseBtn.className = "rednote-floating-panel-button collapse-button";
      this.collapseBtn.title = "\u6298\u53E0";
      this.collapseBtn.textContent = "\u2212";
      this.collapseBtn.addEventListener("click", () => this.toggleCollapse());
      buttons.appendChild(this.collapseBtn);
      if (this.options.onClose) {
        const closeBtn = document.createElement("button");
        closeBtn.className = "rednote-floating-panel-button close-button";
        closeBtn.title = "\u5173\u95ED";
        closeBtn.textContent = "\u2715";
        closeBtn.addEventListener("click", () => this.options.onClose?.());
        buttons.appendChild(closeBtn);
      }
      this.header.appendChild(buttons);
      this.header.addEventListener("dblclick", (e) => {
        if (e.target.closest(".rednote-floating-panel-button")) return;
        this.toggleWindowMode();
      });
      this.contentContainer = document.createElement("div");
      this.contentContainer.className = "rednote-floating-panel-content";
      this.iframe = document.createElement("iframe");
      this.iframe.src = this.options.iframeSrc;
      this.iframe.className = "rednote-floating-panel-iframe";
      this.iframe.allow = "clipboard-write";
      this.contentContainer.appendChild(this.iframe);
      this.wrapper.appendChild(this.header);
      this.wrapper.appendChild(this.contentContainer);
      this.element.appendChild(this.wrapper);
      document.body.appendChild(this.element);
      this.applyInitialGeometry();
      requestAnimationFrame(() => {
        this.element.classList.add("visible");
      });
    }
    applyInitialGeometry() {
      if (this.useWindowMode) {
        const saved = this.loadWindowSize();
        if (saved) {
          this.element.style.width = `${saved.width}px`;
          this.element.style.height = `${saved.height}px`;
          this.element.style.left = `${saved.left}px`;
          this.element.style.top = `${saved.top}px`;
          this.element.style.transform = "none";
        } else {
          this.element.style.width = "80%";
          this.element.style.height = "80%";
          this.element.style.maxWidth = "800px";
          this.element.style.maxHeight = "600px";
          this.element.style.left = "50%";
          this.element.style.top = "50%";
          this.element.style.transform = "translate(-50%, -50%)";
        }
        this.element.style.position = "fixed";
      } else {
        this.element.style.width = "100vw";
        this.element.style.height = "100vh";
        this.element.style.left = "0";
        this.element.style.top = "0";
        this.element.style.transform = "none";
        this.element.style.maxWidth = "none";
        this.element.style.maxHeight = "none";
      }
    }
    createResizeHandles() {
      if (this.resizeHandlesContainer) return;
      this.resizeHandlesContainer = document.createElement("div");
      this.resizeHandlesContainer.className = "rednote-floating-panel-resize-handles";
      this.resizeHandlesContainer.style.setProperty("--handle-width", `${this.handleWidth}px`);
      this.resizeHandlesContainer.style.setProperty("--border-radius", `${this.borderRadius}px`);
      const handles = [
        { name: "top-left", className: "corner top-left" },
        { name: "top", className: "edge top" },
        { name: "top-right", className: "corner top-right" },
        { name: "left", className: "edge left" },
        { name: "right", className: "edge right" },
        { name: "bottom-left", className: "corner bottom-left" },
        { name: "bottom", className: "edge bottom" },
        { name: "bottom-right", className: "corner bottom-right" }
      ];
      for (const handle of handles) {
        const el = document.createElement("div");
        el.className = `rednote-resize-handle ${handle.className}`;
        el.setAttribute("data-handle", handle.name);
        this.resizeHandlesContainer.appendChild(el);
      }
      this.element.insertBefore(this.resizeHandlesContainer, this.element.firstChild);
    }
    enableDrag() {
      const header = this.header;
      header.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".rednote-floating-panel-button")) return;
        if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
        e.preventDefault();
        header.setPointerCapture(e.pointerId);
        this.dragging = true;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.totalDragDistance = 0;
        const rect = this.element.getBoundingClientRect();
        this.initialLeft = rect.left;
        this.initialTop = rect.top;
        this.element.style.transition = "none";
        this.element.classList.add("dragging");
      });
      header.addEventListener("pointermove", (e) => {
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
        this.element.style.transform = "none";
      });
      header.addEventListener("pointerup", (e) => {
        if (!this.dragging) return;
        header.releasePointerCapture(e.pointerId);
        this.dragging = false;
        this.element.classList.remove("dragging");
        if (this.useWindowMode) {
          this.saveWindowSize();
        }
        if (this.totalDragDistance > 5) {
          header.style.pointerEvents = "none";
          setTimeout(() => {
            header.style.pointerEvents = "auto";
          }, 100);
        }
      });
      header.addEventListener("pointercancel", () => {
        this.dragging = false;
        this.element.classList.remove("dragging");
      });
    }
    enableResize() {
      if (!this.resizeHandlesContainer) return;
      const handles = this.resizeHandlesContainer.querySelectorAll(".rednote-resize-handle");
      handles.forEach((handle) => {
        handle.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const handleType = handle.getAttribute("data-handle");
          const rect = this.element.getBoundingClientRect();
          const startX = e.clientX;
          const startY = e.clientY;
          const startWidth = rect.width;
          const startHeight = rect.height;
          const startLeft = rect.left;
          const startTop = rect.top;
          handle.setPointerCapture(e.pointerId);
          handle.classList.add("resizing");
          this.element.style.transition = "none";
          const onMove = (moveEvent) => {
            const deltaX = moveEvent.clientX - startX;
            const deltaY = moveEvent.clientY - startY;
            let newWidth = startWidth;
            let newHeight = startHeight;
            let newLeft = startLeft;
            let newTop = startTop;
            switch (handleType) {
              case "top-left":
                newWidth = Math.max(this.minWidth, startWidth - deltaX);
                newHeight = Math.max(this.minHeight, startHeight - deltaY);
                newLeft = startLeft + (startWidth - newWidth);
                newTop = startTop + (startHeight - newHeight);
                break;
              case "top":
                newHeight = Math.max(this.minHeight, startHeight - deltaY);
                newTop = startTop + (startHeight - newHeight);
                break;
              case "top-right":
                newWidth = Math.max(this.minWidth, startWidth + deltaX);
                newHeight = Math.max(this.minHeight, startHeight - deltaY);
                newTop = startTop + (startHeight - newHeight);
                break;
              case "left":
                newWidth = Math.max(this.minWidth, startWidth - deltaX);
                newLeft = startLeft + (startWidth - newWidth);
                break;
              case "right":
                newWidth = Math.max(this.minWidth, startWidth + deltaX);
                break;
              case "bottom-left":
                newWidth = Math.max(this.minWidth, startWidth - deltaX);
                newHeight = Math.max(this.minHeight, startHeight + deltaY);
                newLeft = startLeft + (startWidth - newWidth);
                break;
              case "bottom":
                newHeight = Math.max(this.minHeight, startHeight + deltaY);
                break;
              case "bottom-right":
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
            this.element.style.transform = "none";
            this.element.style.maxWidth = "none";
            this.element.style.maxHeight = "none";
          };
          const onUp = () => {
            handle.releasePointerCapture(e.pointerId);
            handle.classList.remove("resizing");
            const currentRect = this.element.getBoundingClientRect();
            const isMaximized = currentRect.width >= window.innerWidth - 1 && currentRect.height >= window.innerHeight - 1;
            if (isMaximized) {
              this.clearWindowSize();
              this.toggleWindowMode();
            } else {
              this.saveWindowSize();
            }
            document.removeEventListener("pointermove", onMove);
            document.removeEventListener("pointerup", onUp);
            document.removeEventListener("pointercancel", onUp);
          };
          document.addEventListener("pointermove", onMove);
          document.addEventListener("pointerup", onUp);
          document.addEventListener("pointercancel", onUp);
        });
      });
    }
    bindWindowResize() {
      let resizeTimeout;
      window.addEventListener("resize", () => {
        if (!this.useWindowMode) return;
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => this.adjustToViewport(), 100);
      });
    }
    adjustToViewport() {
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
    toggleWindowMode() {
      if (this.collapsed) {
        this.toggleCollapse();
        return;
      }
      this.useWindowMode = !this.useWindowMode;
      this.savePreference();
      this.element.classList.remove("window-mode", "fullscreen-mode");
      this.element.classList.add(this.useWindowMode ? "window-mode" : "fullscreen-mode");
      if (this.useWindowMode) {
        this.applyInitialGeometry();
        if (!this.resizeHandlesContainer) {
          this.createResizeHandles();
          this.enableResize();
        } else {
          this.resizeHandlesContainer.style.display = "block";
        }
        this.modeToggleBtn.textContent = "\u26F6";
        this.modeToggleBtn.title = "\u5207\u6362\u5230\u5168\u5C4F\u6A21\u5F0F";
      } else {
        this.element.style.width = "100vw";
        this.element.style.height = "100vh";
        this.element.style.left = "0";
        this.element.style.top = "0";
        this.element.style.transform = "none";
        this.element.style.maxWidth = "none";
        this.element.style.maxHeight = "none";
        if (this.resizeHandlesContainer) {
          this.resizeHandlesContainer.style.display = "none";
        }
        this.modeToggleBtn.textContent = "\u25F1";
        this.modeToggleBtn.title = "\u5207\u6362\u5230\u7A97\u53E3\u6A21\u5F0F";
      }
    }
    toggleCollapse() {
      if (!this.useWindowMode) return;
      this.collapsed = !this.collapsed;
      this.postMessageToIframe({ type: "PANEL_COLLAPSE", collapsed: this.collapsed });
      if (this.collapsed) {
        const rect = this.element.getBoundingClientRect();
        this.preCollapseRect = { width: rect.width, height: rect.height, left: rect.left, top: rect.top };
        this.element.style.width = "48px";
        this.element.style.height = "48px";
        this.element.style.minWidth = "48px";
        this.element.style.minHeight = "48px";
        this.collapseBtn.textContent = "+";
        this.collapseBtn.title = "\u5C55\u5F00";
      } else {
        const saved = this.preCollapseRect ?? this.loadWindowSize();
        if (saved) {
          this.element.style.width = `${saved.width}px`;
          this.element.style.height = `${saved.height}px`;
          this.element.style.left = `${saved.left}px`;
          this.element.style.top = `${saved.top}px`;
          this.element.style.transform = "none";
        } else {
          this.element.style.width = "80%";
          this.element.style.height = "80%";
          this.element.style.left = "50%";
          this.element.style.top = "50%";
          this.element.style.transform = "translate(-50%, -50%)";
        }
        this.element.style.minWidth = "";
        this.element.style.minHeight = "";
        this.collapseBtn.textContent = "\u2212";
        this.collapseBtn.title = "\u6298\u53E0";
      }
    }
    postMessageToIframe(data) {
      try {
        this.iframe.contentWindow?.postMessage(data, "*");
      } catch {
      }
    }
    savePreference() {
      try {
        localStorage.setItem(STORAGE_KEY_MODE, JSON.stringify({ useWindowMode: this.useWindowMode, timestamp: Date.now() }));
      } catch {
      }
    }
    loadPreference() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_MODE);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.useWindowMode === "boolean") {
            this.useWindowMode = parsed.useWindowMode;
          }
        }
      } catch {
      }
    }
    saveWindowSize() {
      if (!this.element || !this.useWindowMode) return;
      const rect = this.element.getBoundingClientRect();
      try {
        localStorage.setItem(STORAGE_KEY_SIZE, JSON.stringify({
          width: rect.width,
          height: rect.height,
          left: rect.left,
          top: rect.top,
          timestamp: Date.now()
        }));
      } catch {
      }
    }
    loadWindowSize() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_SIZE);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.width && parsed.height) {
            return parsed;
          }
        }
      } catch {
      }
      return null;
    }
    clearWindowSize() {
      try {
        localStorage.removeItem(STORAGE_KEY_SIZE);
      } catch {
      }
    }
    destroy() {
      if (this.element && this.element.parentNode) {
        this.element.parentNode.removeChild(this.element);
      }
    }
  };

  // src/shared/types.ts
  var MAX_COLLECT_ITEMS = 2e3;
  var SCROLL_WAIT_MS = 1e3;
  var STALE_SCROLL_ROUNDS = 3;
  var FETCH_TIMEOUT_MS = 12e4;

  // src/shared/selectors.ts
  var SELECTORS = {
    // Profile page - note list
    feedsContainer: "#userPostedFeeds",
    noteItem: "#userPostedFeeds section.note-item",
    exploreLink: 'a[href*="/explore/"]',
    coverLink: "a.cover",
    titleSpan: "a.title span",
    playIcon: ".play-icon",
    topTag: ".top-tag-area",
    likeCount: ".like-wrapper .count",
    feedsLoading: ".feeds-loading",
    userPage: ".user-page",
    activeTab: ".reds-tab-item.active",
    // Detail page - common
    detailTitle: "#detail-title",
    detailDesc: "#detail-desc",
    detailNoteText: "#detail-desc .note-text",
    // Detail page - video
    detailVideo: "video",
    // Detail page - image (swiper)
    detailSwiperSlide: ".swiper-slide img[src]",
    detailSwiperWrapper: ".swiper-wrapper"
  };
  function extractNoteIdFromHref(href) {
    const exploreMatch = href.match(/\/explore\/([a-f0-9]+)/i);
    if (exploreMatch) return exploreMatch[1];
    const profileMatch = href.match(/\/user\/profile\/[^/]+\/([a-f0-9]+)/i);
    if (profileMatch) return profileMatch[1];
    return null;
  }

  // src/shared/state-parser.ts
  function parseInitialStateFromScript(html) {
    if (html) {
      const prefix = "window.__INITIAL_STATE__ = ";
      const prefixIdx = html.indexOf(prefix);
      if (prefixIdx === -1) {
        const altPrefix = "window.__INITIAL_STATE__=";
        const altIdx = html.indexOf(altPrefix);
        if (altIdx === -1) return null;
        const json2 = extractJsonObject(html, altIdx + altPrefix.length);
        if (!json2) return null;
        return parseJsonSafe(json2);
      }
      const json = extractJsonObject(html, prefixIdx + prefix.length);
      if (!json) return null;
      return parseJsonSafe(json);
    }
    if (typeof window !== "undefined" && window.__INITIAL_STATE__) {
      return window.__INITIAL_STATE__;
    }
    return null;
  }
  function extractJsonObject(html, startPos) {
    let i = startPos;
    while (i < html.length && /\s/.test(html[i])) i++;
    if (i >= html.length || html[i] !== "{") return null;
    let depth = 0;
    let inString = false;
    let escape = false;
    for (; i < html.length; i++) {
      const ch = html[i];
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\" && inString) {
        escape = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          return html.substring(startPos, i + 1).trim();
        }
      }
    }
    return null;
  }
  function parseJsonSafe(json) {
    try {
      const cleaned = json.replace(/:undefined\b/g, ":null").replace(/:void\s*0\b/g, ":null");
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
  function getListNotesFromState(state) {
    if (!state?.user?.notes?.length) return [];
    const tabIndex = state.user.activeTab?.index ?? 0;
    return state.user.notes[tabIndex] ?? state.user.notes[0] ?? [];
  }
  function hasMoreNotes(state) {
    if (!state?.user?.noteQueries?.length) return true;
    const tabIndex = state.user.activeTab?.index ?? 0;
    return state.user.noteQueries[tabIndex]?.hasMore ?? true;
  }
  function mapNoteType(rawType) {
    return rawType === "video" ? "video" : "page";
  }
  function buildDetailUrl(noteId, xsecToken, userId) {
    if (userId) {
      return `https://www.xiaohongshu.com/user/profile/${userId}/${noteId}?xsec_token=${encodeURIComponent(xsecToken)}&xsec_source=pc_user`;
    }
    return `https://www.xiaohongshu.com/explore/${noteId}?xsec_token=${encodeURIComponent(xsecToken)}&xsec_source=pc_feed`;
  }
  function rawNoteToItem(raw, userId, index = 0) {
    const card = raw.noteCard;
    const noteId = card?.noteId ?? raw.id;
    if (!noteId) return null;
    const xsecToken = raw.xsecToken ?? card?.xsecToken ?? "";
    const title = card?.displayTitle?.trim() || "\u65E0\u6807\u9898";
    return {
      noteId,
      type: mapNoteType(card?.type),
      title,
      detailUrl: xsecToken ? buildDetailUrl(noteId, xsecToken, userId) : `https://www.xiaohongshu.com/explore/${noteId}`,
      xsecToken,
      isPinned: card?.interactInfo?.sticky ?? false,
      likeCount: card?.interactInfo?.likedCount ?? "0",
      time: card?.time,
      index: raw.index ?? index,
      selected: true,
      status: "collected"
    };
  }
  function parseNoteFromDomElement(el, index, userId) {
    const exploreLink = el.querySelector(SELECTORS.exploreLink);
    const coverLink = el.querySelector(SELECTORS.coverLink);
    const href = exploreLink?.getAttribute("href") ?? coverLink?.href ?? "";
    const noteId = extractNoteIdFromHref(href);
    if (!noteId) return null;
    const titleEl = el.querySelector(SELECTORS.titleSpan);
    const title = titleEl?.textContent?.trim() || "\u65E0\u6807\u9898";
    const isVideo = !!el.querySelector(SELECTORS.playIcon);
    const isPinned = !!el.querySelector(SELECTORS.topTag);
    const likeEl = el.querySelector(SELECTORS.likeCount);
    const detailUrl = coverLink?.href ?? `https://www.xiaohongshu.com/explore/${noteId}`;
    let xsecToken = "";
    try {
      const url = new URL(detailUrl);
      xsecToken = url.searchParams.get("xsec_token") ?? "";
    } catch {
    }
    return {
      noteId,
      type: isVideo ? "video" : "page",
      title,
      detailUrl,
      xsecToken,
      isPinned,
      likeCount: likeEl?.textContent?.trim() ?? "0",
      index: Number(el.getAttribute("data-index") ?? index),
      selected: true,
      status: "collected"
    };
  }
  function mergeNoteItems(existing, incoming) {
    for (const item of incoming) {
      const prev = existing.get(item.noteId);
      if (!prev) {
        existing.set(item.noteId, item);
        continue;
      }
      existing.set(item.noteId, {
        ...prev,
        ...item,
        detailUrl: item.detailUrl || prev.detailUrl,
        xsecToken: item.xsecToken || prev.xsecToken,
        title: item.title !== "\u65E0\u6807\u9898" ? item.title : prev.title
      });
    }
  }
  function getBestImageUrl(img) {
    if (img.urlDefault) return img.urlDefault;
    if (img.originUrl) return img.originUrl;
    if (img.originalUrl) return img.originalUrl;
    if (img.url) return img.url;
    const infoList = img.infoList ?? [];
    const dft = infoList.find((i) => i.imageScene === "WB_DFT");
    if (dft?.url) return dft.url;
    return infoList[infoList.length - 1]?.url ?? null;
  }
  function extractVideoUrl(detail) {
    const video = detail.video;
    if (!video) return null;
    const consumer = video.consumer;
    if (consumer) {
      const key = consumer.originVideoKey ?? consumer.origin_video_key;
      if (key && typeof key === "string") {
        for (const domain of VIDEO_CDN_DOMAINS) {
          const url = `https://${domain}/${key}`;
          if (looksLikeVideoUrl(url)) return url;
        }
        return `https://sns-video-bd.xhscdn.com/${key}`;
      }
    }
    const streams = video.media?.stream;
    if (streams) {
      for (const codec of PREFERRED_CODECS) {
        const arr = streams[codec];
        if (!Array.isArray(arr) || arr.length === 0) continue;
        const master = arr[0].master_url;
        if (typeof master === "string" && looksLikeVideoUrl(master)) return master;
        const direct = arr[0].url;
        if (typeof direct === "string" && looksLikeVideoUrl(direct)) return direct;
        const backups = arr[0].backup_urls;
        if (Array.isArray(backups)) {
          for (const bu of backups) {
            if (typeof bu === "string" && looksLikeVideoUrl(bu)) return bu;
          }
        }
      }
    }
    const found = findVideoUrlInObject(video);
    if (found) return found;
    return null;
  }
  function findVideoUrlInObject(obj, depth = 0) {
    if (depth > 12) return null;
    if (!obj || typeof obj !== "object") return null;
    if (Array.isArray(obj)) {
      for (const item of obj) {
        const found = findVideoUrlInObject(item, depth + 1);
        if (found) return found;
      }
      return null;
    }
    for (const [, value] of Object.entries(obj)) {
      if (typeof value === "string" && looksLikeVideoUrl(value)) {
        return value;
      }
      if (typeof value === "object") {
        const found = findVideoUrlInObject(value, depth + 1);
        if (found) return found;
      }
    }
    return null;
  }
  var VIDEO_CDN_DOMAINS = [
    "sns-video-qc.xhscdn.com",
    "sns-video-bd.xhscdn.com",
    "sns-video-hw.xhscdn.com",
    "sns-video-al.xhscdn.com"
  ];
  var PREFERRED_CODECS = ["h264", "h265", "av1", "h266", "vp9"];
  var VIDEO_URL_PATTERNS = [
    /\.xhscdn\.com\//,
    /\.m3u8(\?|$)/,
    /\/stream\//,
    /\/notes?_pre_post\//
  ];
  function looksLikeVideoUrl(url) {
    if (!url || url.length < 20) return false;
    if (!url.startsWith("http")) return false;
    return VIDEO_URL_PATTERNS.some((p) => p.test(url));
  }
  function debugVideoStructure(detail) {
    const video = detail.video;
    if (!video) return "detail.video = undefined";
    const parts = [];
    if (video.consumer) {
      const keys = Object.keys(video.consumer).filter((k) => {
        const v = video.consumer[k];
        return typeof v === "string" || typeof v === "number";
      });
      if (keys.length) parts.push(`consumer: {${keys.join(", ")}}`);
    }
    const streams = video.media?.stream;
    if (streams) {
      const codecs = Object.keys(streams).filter((k) => Array.isArray(streams[k]) && streams[k].length > 0);
      if (codecs.length) {
        for (const c of codecs) {
          const entry = streams[c]?.[0];
          if (!entry) continue;
          const urlKeys = Object.keys(entry).filter((k) => {
            const v = entry[k];
            return typeof v === "string" && v.startsWith("http");
          });
          const hasMaster = typeof entry.master_url === "string" ? "\u2713" : "\u2717";
          const hasUrl = typeof entry.url === "string" ? "\u2713" : "\u2717";
          const hasBackups = Array.isArray(entry.backup_urls) ? entry.backup_urls.length : 0;
          parts.push(`${c}: master_url=${hasMaster} url=${hasUrl} backups=${hasBackups} urlKeys=[${urlKeys.join(",")}]`);
        }
      }
    }
    const topKeys = Object.keys(video).filter((k) => k !== "consumer" && k !== "media");
    const scalarKeys = topKeys.filter((k) => {
      const v = video[k];
      return typeof v === "string" || typeof v === "number";
    });
    if (scalarKeys.length) parts.push(`top: {${scalarKeys.join(", ")}}`);
    return parts.length ? parts.join(" | ") : "video object present but no recognised fields";
  }
  function extractImageUrls(detail) {
    const list = detail.imageList ?? [];
    const urls = [];
    for (const img of list) {
      const url = getBestImageUrl(img);
      if (url) urls.push(url);
    }
    return urls;
  }
  function extractLiveVideos(detail) {
    const list = detail.imageList ?? [];
    const results = [];
    for (let i = 0; i < list.length; i++) {
      const img = list[i];
      if (img.livePhoto || img.stream) {
        const streams = img.stream;
        if (streams) {
          for (const codec of ["h264", "h265", "h266"]) {
            const arr = streams[codec];
            if (Array.isArray(arr) && arr.length > 0 && typeof arr[0].master_url === "string") {
              results.push({ index: i, url: arr[0].master_url });
              break;
            }
          }
        }
      }
    }
    return results;
  }
  function parseNoteDetailFromState(state, noteId) {
    const map = state?.note?.noteDetailMap;
    if (!map) return null;
    return map[noteId]?.note ?? null;
  }
  function extractUserIdFromUrl(url) {
    const match = url.match(/\/user\/profile\/([a-f0-9]+)/i);
    return match ? match[1] : null;
  }
  function isProfileNotesPage() {
    if (typeof window === "undefined") return false;
    const path = window.location.pathname;
    if (!/^\/user\/profile\/[a-f0-9]+$/i.test(path)) return false;
    const activeTab = document.querySelector(SELECTORS.activeTab);
    if (activeTab && !activeTab.textContent?.includes("\u7B14\u8BB0")) return false;
    return true;
  }

  // src/shared/messaging.ts
  var MessageType = {
    COLLECT_START: "COLLECT_START",
    COLLECT_STOP: "COLLECT_STOP",
    COLLECT_PROGRESS: "COLLECT_PROGRESS",
    COLLECT_DONE: "COLLECT_DONE",
    FETCH_NOTE_DETAIL: "FETCH_NOTE_DETAIL",
    NOTE_DETAIL_RESULT: "NOTE_DETAIL_RESULT",
    GET_TAB_ID: "GET_TAB_ID",
    TAB_ID_RESPONSE: "TAB_ID_RESPONSE",
    REFRESH_DETAIL_URL: "REFRESH_DETAIL_URL",
    OPEN_DIR_PICKER: "OPEN_DIR_PICKER",
    DIRECTORY_PICKED: "DIRECTORY_PICKED",
    FETCH_VIDEO_VIA_TAB: "FETCH_VIDEO_VIA_TAB",
    FETCH_NOTE_DATE: "FETCH_NOTE_DATE",
    GET_AUTHOR_NAME: "GET_AUTHOR_NAME"
  };
  function isExtensionMessage(msg) {
    return typeof msg === "object" && msg !== null && "type" in msg && typeof msg.type === "string";
  }

  // src/content/collector.ts
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function isLoading() {
    return !!document.querySelector(SELECTORS.feedsLoading);
  }
  function getScrollContainer() {
    return document.querySelector(SELECTORS.userPage) ?? document.documentElement;
  }
  function collectFromState(userId) {
    const state = parseInitialStateFromScript();
    const rawNotes = getListNotesFromState(state);
    return rawNotes.map((raw, i) => rawNoteToItem(raw, userId ?? void 0, i)).filter((n) => n !== null);
  }
  function collectFromDom() {
    const userId = extractUserIdFromUrl(window.location.href);
    const elements = document.querySelectorAll(SELECTORS.noteItem);
    const items = [];
    elements.forEach((el, i) => {
      const item = parseNoteFromDomElement(el, i, userId ?? void 0);
      if (item) items.push(item);
    });
    return items;
  }
  function currentSnapshot(userId) {
    const map = /* @__PURE__ */ new Map();
    mergeNoteItems(map, collectFromState(userId));
    mergeNoteItems(map, collectFromDom());
    return Array.from(map.values()).sort((a, b) => a.index - b.index);
  }
  function toProgressPayload(items) {
    const videoCount = items.filter((i) => i.type === "video").length;
    const pageCount = items.filter((i) => i.type === "page").length;
    return {
      scanned: items.length,
      videoCount,
      pageCount,
      items
    };
  }
  function sendProgress(items) {
    chrome.runtime.sendMessage({
      type: MessageType.COLLECT_PROGRESS,
      payload: toProgressPayload(items)
    });
  }
  function sendDone(items) {
    chrome.runtime.sendMessage({
      type: MessageType.COLLECT_DONE,
      payload: { items }
    });
  }
  var NoteCollector = class {
    running = false;
    stopRequested = false;
    userId;
    // Accumulated items that persist across scroll rounds.
    // Without this, items that leave the DOM or __INITIAL_STATE__ during
    // virtual scrolling would be lost on the next snapshot() call.
    accumulated = /* @__PURE__ */ new Map();
    constructor() {
      this.userId = extractUserIdFromUrl(window.location.href);
    }
    isRunning() {
      return this.running;
    }
    stop() {
      this.stopRequested = true;
    }
    snapshot() {
      const current = currentSnapshot(this.userId);
      mergeNoteItems(this.accumulated, current);
      return Array.from(this.accumulated.values()).sort((a, b) => a.index - b.index);
    }
    async start(startPosition = "top") {
      if (this.running) return this.snapshot();
      this.running = true;
      this.stopRequested = false;
      this.accumulated.clear();
      let items = this.snapshot();
      sendProgress(items);
      if (startPosition === "top") {
        window.scrollTo({ top: 0, behavior: "instant" });
        const container2 = getScrollContainer();
        if (container2 !== document.documentElement) {
          container2.scrollTop = 0;
        }
        await sleep(500);
        items = this.snapshot();
        sendProgress(items);
      }
      let staleRounds = 0;
      let scrollStuckRounds = 0;
      let prevCount = items.length;
      const container = getScrollContainer();
      let lastScrollHeight = container.scrollHeight;
      while (!this.stopRequested && items.length < MAX_COLLECT_ITEMS) {
        const beforeScrollHeight = container.scrollHeight;
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
        container.scrollTop = container.scrollHeight;
        await sleep(SCROLL_WAIT_MS);
        items = this.snapshot();
        sendProgress(items);
        if (items.length >= MAX_COLLECT_ITEMS) break;
        const state = parseInitialStateFromScript();
        const more = hasMoreNotes(state);
        const loading = isLoading();
        const afterScrollHeight = container.scrollHeight;
        if (items.length === prevCount) {
          staleRounds += 1;
        } else {
          staleRounds = 0;
          prevCount = items.length;
        }
        if (afterScrollHeight === beforeScrollHeight || afterScrollHeight === lastScrollHeight) {
          scrollStuckRounds += 1;
        } else {
          scrollStuckRounds = 0;
          lastScrollHeight = afterScrollHeight;
        }
        if (staleRounds >= STALE_SCROLL_ROUNDS && !loading && !more || scrollStuckRounds >= 2) {
          break;
        }
      }
      this.running = false;
      sendDone(items);
      return items;
    }
  };
  function refreshDetailUrlFromDom(noteId) {
    const elements = document.querySelectorAll(SELECTORS.noteItem);
    for (const el of elements) {
      const explore = el.querySelector(SELECTORS.exploreLink);
      const cover = el.querySelector(SELECTORS.coverLink);
      const href = explore?.href ?? cover?.href ?? "";
      if (href.includes(noteId)) {
        return cover?.href ?? href;
      }
    }
    return null;
  }

  // src/content/detail-fetcher.ts
  function timeoutController() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    return { signal: controller.signal, clear: () => clearTimeout(timer) };
  }
  function extractMetadata(detail) {
    return {
      title: detail.title?.trim() ?? "",
      desc: detail.desc?.trim() ?? "",
      likeCount: detail.interactInfo?.likedCount,
      time: detail.time,
      ipLocation: detail.ipLocation,
      tags: detail.tagList?.map((t) => t.name).filter((n) => !!n),
      author: detail.user?.nickname
    };
  }
  async function fetchDetailHtml(detailUrl) {
    const { signal, clear } = timeoutController();
    try {
      const res = await fetch(detailUrl, {
        credentials: "include",
        signal,
        headers: { Accept: "text/html,application/xhtml+xml" }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } finally {
      clear();
    }
  }
  function tryParseFromState(html, noteId, listType) {
    const state = parseInitialStateFromScript(html);
    const detail = parseNoteDetailFromState(state, noteId);
    if (!detail) return null;
    const type = detail.type === "video" ? "video" : "page";
    const meta = extractMetadata(detail);
    if (type === "video") {
      let videoUrl = extractVideoUrl(detail);
      if (!videoUrl) {
        videoUrl = extractVideoUrlFromHtml(html);
      }
      if (!videoUrl) {
        const debug = debugVideoStructure(detail);
        return { noteId, type, ...meta, images: [], error: `\u672A\u627E\u5230\u89C6\u9891\u5730\u5740 [${debug}]` };
      }
      return { noteId, type, ...meta, images: [], videoUrl };
    }
    const images = extractImageUrls(detail);
    const liveVideos = extractLiveVideos(detail);
    if (images.length === 0) {
      return { noteId, type, ...meta, images: [], error: "\u672A\u627E\u5230\u56FE\u7247" };
    }
    return { noteId, type, ...meta, images, liveVideos: liveVideos.length > 0 ? liveVideos : void 0 };
  }
  async function fetchViaApi(noteId, listType) {
    const { signal, clear } = timeoutController();
    try {
      const apiUrl = "https://edith.xiaohongshu.com/api/sns/web/v1/feed";
      const body = JSON.stringify({
        source_note_id: noteId,
        image_scenes: ["CRD_WM_WEBP"],
        extra: { need_body_topic: "1" }
      });
      const res = await fetch(apiUrl, {
        method: "POST",
        credentials: "include",
        signal,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json.code !== "0" && json.code !== 0 && !json.success) return null;
      let detail = null;
      if (json.data?.items?.length) {
        detail = json.data.items[0].note_card ?? null;
      }
      if (!detail && json.data?.noteDetailMap) {
        const entry = json.data.noteDetailMap[noteId];
        detail = entry?.note ?? null;
      }
      if (!detail) return null;
      const type = detail.type === "video" ? "video" : "page";
      const meta = extractMetadata(detail);
      if (type === "video") {
        const videoUrl = extractVideoUrl(detail);
        if (!videoUrl) {
          return { noteId, type, ...meta, images: [], error: "API: \u672A\u627E\u5230\u89C6\u9891\u5730\u5740" };
        }
        return { noteId, type, ...meta, images: [], videoUrl };
      }
      const images = extractImageUrls(detail);
      const liveVideos = extractLiveVideos(detail);
      if (images.length === 0) {
        return { noteId, type, ...meta, images: [], error: "API: \u672A\u627E\u5230\u56FE\u7247" };
      }
      return { noteId, type, ...meta, images, liveVideos: liveVideos.length > 0 ? liveVideos : void 0 };
    } catch {
      return null;
    } finally {
      clear();
    }
  }
  function tryParseFromDom(html, noteId, listType) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const titleEl = doc.querySelector("#detail-title");
    const title = titleEl?.textContent?.trim() ?? "";
    const descEl = doc.querySelector("#detail-desc .note-text");
    const desc = descEl?.textContent?.trim() ?? "";
    const hasVideo = !!doc.querySelector("video");
    const hasSwiper = !!doc.querySelector(".swiper-slide");
    if (hasVideo || listType === "video") {
      const videoUrl = extractVideoUrlFromHtml(html);
      if (!videoUrl) {
        return {
          noteId,
          type: "video",
          title,
          desc,
          images: [],
          error: "DOM: \u89C6\u9891\u4F7F\u7528blob URL\uFF0C\u65E0\u6CD5\u76F4\u63A5\u63D0\u53D6\uFF0C\u8BF7\u5C1D\u8BD5API\u65B9\u5F0F"
        };
      }
      return { noteId, type: "video", title, desc, images: [], videoUrl };
    }
    if (hasSwiper) {
      const images = [];
      const seen = /* @__PURE__ */ new Set();
      const slides = doc.querySelectorAll(".swiper-slide img[src]");
      slides.forEach((img) => {
        const src = img.getAttribute("src");
        if (src && !seen.has(src)) {
          seen.add(src);
          images.push(toOriginalImageUrl(src));
        }
      });
      if (images.length === 0) {
        return { noteId, type: "page", title, desc, images: [], error: "DOM: \u672A\u627E\u5230\u56FE\u7247" };
      }
      return { noteId, type: "page", title, desc, images };
    }
    return null;
  }
  function extractVideoUrlFromHtml(html) {
    const CDN_DOMAINS = [
      "sns-video-qc.xhscdn.com",
      "sns-video-bd.xhscdn.com",
      "sns-video-hw.xhscdn.com",
      "sns-video-al.xhscdn.com"
    ];
    const keyMatch = html.match(/originVideoKey["\s:]+["']([^"']+)["']/);
    const keyMatch2 = html.match(/origin_video_key["\s:]+["']([^"']+)["']/);
    const key = keyMatch?.[1] ?? keyMatch2?.[1];
    if (key) {
      for (const domain of CDN_DOMAINS) {
        const url = `https://${domain}/${key}`;
        if (looksLikeVideoUrl2(url)) return url;
      }
      return `https://sns-video-bd.xhscdn.com/${key}`;
    }
    const m3u8Match = html.match(/(https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*)/);
    if (m3u8Match) return m3u8Match[1];
    const masterMatch = html.match(/master_url["\s:]+["'](https?:\/\/[^"']+)["']/);
    if (masterMatch) return masterMatch[1];
    const streamMatch = html.match(/(https?:\/\/sns-video[^\s"'<>]+\.xhscdn\.com\/stream\/[^\s"'<>]+)/);
    if (streamMatch) return streamMatch[1];
    const prePostMatch = html.match(/(https?:\/\/sns-video[^\s"'<>]+\.xhscdn\.com\/[^\s"'<>]*notes?_pre_post\/[^\s"'<>]+)/);
    if (prePostMatch) return prePostMatch[1];
    const anyCdnMatch = html.match(/(https?:\/\/[^\s"'<>]+\.xhscdn\.com\/[^\s"'<>]+\.(?:mp4|m3u8|ts)[^\s"'<>]*)/);
    if (anyCdnMatch) return anyCdnMatch[1];
    return null;
  }
  function looksLikeVideoUrl2(url) {
    if (!url || url.length < 20) return false;
    if (!url.startsWith("http")) return false;
    return /\.xhscdn\.com\/|\.m3u8|\/stream\//.test(url);
  }
  function toOriginalImageUrl(url) {
    const bangIndex = url.lastIndexOf("!");
    if (bangIndex > 0) {
      return url.substring(0, bangIndex);
    }
    return url;
  }
  async function fetchVideoViaTab(noteId, detailUrl) {
    try {
      const result = await chrome.runtime.sendMessage({
        type: MessageType.FETCH_VIDEO_VIA_TAB,
        payload: { noteId, detailUrl }
      });
      if (result?.videoUrl) {
        return { noteId, type: "video", title: "", desc: "", images: [], videoUrl: result.videoUrl };
      }
      return null;
    } catch {
      return null;
    }
  }
  async function fetchNoteDetail(noteId, detailUrl, listType) {
    const makeError = (error) => ({
      noteId,
      type: listType,
      title: "",
      desc: "",
      images: [],
      error
    });
    try {
      const html = await fetchDetailHtml(detailUrl);
      const stateResult = tryParseFromState(html, noteId, listType);
      if (stateResult && !stateResult.error) {
        return stateResult;
      }
      const apiResult = await fetchViaApi(noteId, listType);
      if (apiResult && !apiResult.error) {
        return apiResult;
      }
      const domResult = tryParseFromDom(html, noteId, listType);
      if (domResult && !domResult.error) {
        return domResult;
      }
      if (listType === "video") {
        const tabResult = await fetchVideoViaTab(noteId, detailUrl);
        if (tabResult && !tabResult.error) {
          return tabResult;
        }
        if (tabResult) return tabResult;
      }
      if (stateResult) return stateResult;
      if (apiResult) return apiResult;
      if (domResult) return domResult;
      return makeError("\u65E0\u6CD5\u89E3\u6790\u7B14\u8BB0\u8BE6\u60C5\uFF0C\u8BF7\u786E\u8BA4\u5DF2\u767B\u5F55\u4E14\u94FE\u63A5\u6709\u6548");
    } catch (err) {
      const message = err instanceof Error ? err.message : "\u83B7\u53D6\u8BE6\u60C5\u5931\u8D25";
      return makeError(message);
    }
  }

  // src/content/content.ts
  var PANEL_ID = "rednote-collector-panel-host";
  var collector = null;
  var panel = null;
  async function injectPanel() {
    if (document.getElementById(PANEL_ID)) return;
    let tabId = 0;
    try {
      const res = await chrome.runtime.sendMessage({ type: MessageType.GET_TAB_ID });
      tabId = res?.tabId ?? 0;
    } catch {
      tabId = 0;
    }
    panel = new FloatingPanel({
      id: PANEL_ID,
      title: "RednoteCollector",
      iframeSrc: chrome.runtime.getURL("panel/panel.html") + `?tabId=${tabId}`
    });
    const iframe = panel.element.querySelector("iframe");
    window.addEventListener("message", (event) => {
      if (event.source !== iframe.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "PANEL_DRAG_START" || data.type === "PANEL_DRAG_MOVE" || data.type === "PANEL_DRAG_END") {
        return;
      }
      if (data.type === "PANEL_COLLAPSE") {
        const collapsed = !!data.collapsed;
        if (collapsed) {
          const rect = panel.element.getBoundingClientRect();
          panel.element.dataset.prevWidth = String(rect.width);
          panel.element.dataset.prevHeight = String(rect.height);
          panel.element.style.width = "48px";
          panel.element.style.height = "48px";
          panel.element.style.minWidth = "48px";
          panel.element.style.minHeight = "48px";
        } else {
          const prevWidth = panel.element.dataset.prevWidth;
          const prevHeight = panel.element.dataset.prevHeight;
          panel.element.style.width = prevWidth ? `${prevWidth}px` : `${380}px`;
          panel.element.style.height = prevHeight ? `${prevHeight}px` : "calc(100vh - 100px)";
          panel.element.style.minWidth = "";
          panel.element.style.minHeight = "";
        }
      }
    });
  }
  function init() {
    if (!isProfileNotesPage()) {
      const observer = new MutationObserver(() => {
        if (isProfileNotesPage()) {
          injectPanel().catch(console.error);
          observer.disconnect();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
      return;
    }
    injectPanel().catch(console.error);
  }
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isExtensionMessage(message)) return false;
    switch (message.type) {
      case MessageType.COLLECT_START: {
        if (!collector) collector = new NoteCollector();
        if (!collector.isRunning()) {
          const payload = message.payload;
          collector.start(payload?.startPosition ?? "top").catch(console.error);
        }
        sendResponse({ ok: true });
        return true;
      }
      case MessageType.COLLECT_STOP: {
        collector?.stop();
        sendResponse({ ok: true });
        return true;
      }
      case MessageType.FETCH_NOTE_DETAIL: {
        const payload = message.payload;
        const el = document.querySelector(`a[href*="${payload.noteId}"]`)?.closest(SELECTORS.noteItem);
        const isVideo = !!el?.querySelector(SELECTORS.playIcon);
        const listType = payload.listType ?? (isVideo ? "video" : "page");
        fetchNoteDetail(payload.noteId, payload.detailUrl, listType).then(async (result) => {
          if (result.error) {
            const freshUrl = refreshDetailUrlFromDom(payload.noteId);
            if (freshUrl && freshUrl !== payload.detailUrl) {
              const retry = await fetchNoteDetail(payload.noteId, freshUrl, result.type);
              sendResponse(retry);
              return;
            }
          }
          sendResponse(result);
        }).catch((err) => {
          sendResponse({
            noteId: payload.noteId,
            type: "page",
            title: "",
            desc: "",
            images: [],
            error: err instanceof Error ? err.message : "\u8BF7\u6C42\u5931\u8D25"
          });
        });
        return true;
      }
      case MessageType.REFRESH_DETAIL_URL: {
        const payload = message.payload;
        const detailUrl = refreshDetailUrlFromDom(payload.noteId);
        sendResponse({ noteId: payload.noteId, detailUrl: detailUrl ?? void 0 });
        return true;
      }
      case MessageType.GET_AUTHOR_NAME: {
        const authorName = extractAuthorNameFromPage();
        sendResponse({ authorName });
        return true;
      }
      case MessageType.FETCH_NOTE_DATE: {
        const payload = message.payload;
        fetchNoteDateInCurrentTab(payload.detailUrl).then((time) => {
          if (time != null) {
            sendResponse({ noteId: payload.noteId, time });
          } else {
            sendResponse({ noteId: payload.noteId, error: "\u672A\u627E\u5230\u53D1\u5E03\u65E5\u671F" });
          }
        }).catch((err) => {
          sendResponse({ noteId: payload.noteId, error: err instanceof Error ? err.message : "\u8BFB\u53D6\u65E5\u671F\u5931\u8D25" });
        });
        return true;
      }
      default:
        return false;
    }
  });
  function extractAuthorNameFromPage() {
    const selectors = [
      ".user-page .user-nickname",
      ".user-page .username",
      ".user-page .name",
      ".user-page .nickname",
      ".user-info .nickname",
      ".user-info .username",
      '[class*="user-nickname"]',
      '[class*="UserName"]',
      '[class*="username"]'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const text = el?.textContent?.trim();
      if (text && text.length > 0 && text.length < 100) return text;
    }
    const title = document.title;
    const m = title.match(/^(.+?)\s*[-|]/);
    if (m) {
      const name = m[1].trim();
      if (name && name.length < 50) return name;
    }
    return void 0;
  }
  function parseDateText(text) {
    const s = text.trim();
    if (!s) return null;
    const now = /* @__PURE__ */ new Date();
    let cleaned = s.replace(/^(?:编辑于|发布于)\s*/, "");
    let m = cleaned.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (m) {
      return (/* @__PURE__ */ new Date(`${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}T00:00:00`)).getTime();
    }
    m = cleaned.match(/(\d{4})年(\d{1,2})月(\d{1,2})日?/);
    if (m) {
      return (/* @__PURE__ */ new Date(`${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}T00:00:00`)).getTime();
    }
    if (/^刚刚/.test(cleaned)) {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    }
    m = cleaned.match(/^(\d+)\s*分钟前/);
    if (m) {
      const d = new Date(now.getTime() - parseInt(m[1], 10) * 60 * 1e3);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    }
    m = cleaned.match(/^(\d+)\s*小时前/);
    if (m) {
      const d = new Date(now.getTime() - parseInt(m[1], 10) * 3600 * 1e3);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    }
    m = cleaned.match(/^(\d+)\s*天前/);
    if (m) {
      const d = new Date(now.getTime() - parseInt(m[1], 10) * 86400 * 1e3);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    }
    m = cleaned.match(/^昨天\s*(\d{1,2}):(\d{2})/);
    if (m) {
      const d = new Date(now.getTime() - 86400 * 1e3);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    }
    if (/^昨天/.test(cleaned)) {
      const d = new Date(now.getTime() - 86400 * 1e3);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    }
    if (/^前天/.test(cleaned)) {
      const d = new Date(now.getTime() - 2 * 86400 * 1e3);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    }
    m = cleaned.match(/(\d{1,2})[-/](\d{1,2})/);
    if (m) {
      const month = parseInt(m[1], 10);
      const day = parseInt(m[2], 10);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const year = now.getFullYear();
        const date = new Date(year, month - 1, day);
        if (date > now) {
          date.setFullYear(year - 1);
        }
        return date.getTime();
      }
    }
    const ts = Number(s);
    if (!Number.isNaN(ts) && ts > 1e12) {
      return ts;
    }
    if (!Number.isNaN(ts) && ts > 1e9) {
      return ts * 1e3;
    }
    return null;
  }
  function extractDateFromDocument(doc) {
    const el = doc.querySelector("span.date");
    if (el?.textContent) {
      const time = parseDateText(el.textContent);
      if (time != null) return time;
    }
    const fallback = doc.querySelector('[class*="date"]');
    if (fallback?.textContent) {
      const time = parseDateText(fallback.textContent);
      if (time != null) return time;
    }
    return null;
  }
  async function fetchNoteDateInCurrentTab(detailUrl) {
    return new Promise((resolve) => {
      const iframe = document.createElement("iframe");
      iframe.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-1;border:none;";
      iframe.src = detailUrl;
      let resolved = false;
      const cleanup = () => {
        if (!resolved) {
          resolved = true;
          iframe.remove();
        }
      };
      const tryRead = () => {
        try {
          const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
          if (doc?.readyState === "complete" || doc?.readyState === "interactive") {
            const time = extractDateFromDocument(doc);
            if (time != null) {
              cleanup();
              resolve(time);
              return true;
            }
          }
        } catch {
        }
        return false;
      };
      iframe.addEventListener("load", () => {
        setTimeout(() => {
          if (tryRead()) return;
          setTimeout(() => {
            tryRead();
            cleanup();
            resolve(null);
          }, 2e3);
        }, 1500);
      });
      setTimeout(() => {
        cleanup();
        resolve(null);
      }, 2e4);
      document.body.appendChild(iframe);
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
